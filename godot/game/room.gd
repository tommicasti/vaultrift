class_name Room
extends Node

signal snapshot_received(snapshot: Dictionary)
signal closed(reason: String)

const PROTOCOL := 7
const OUTDATED := "The game and the server are different versions: update both."
const AIM_TOLERANCE := 0.05

var hub := SignalRClient.new()
var monsters := {}
var resume_token := ""
var _last_input := {}
var _leaving := false


func _ready() -> void:
	add_child(hub)
	hub.message.connect(_on_message)
	hub.disconnected.connect(_on_disconnected)


func connect_hub() -> Dictionary:
	if hub.is_ready():
		return {"ok": true}
	_leaving = false
	var error := hub.open(Session.hub_url(), Session.auth_headers())
	if error != OK:
		return {"ok": false, "error": "Could not reach the vault at %s." % Session.server_url}
	var outcome: Array = await _first_of(hub.connected, hub.disconnected)
	if outcome[0] == "disconnected":
		return {"ok": false, "error": str(outcome[1]) if str(outcome[1]) != "" else "Could not reach the vault."}
	return {"ok": true}


func create_overworld(hero_id: String, world_id: String, shared: bool) -> Dictionary:
	return await _enter("CreateOverworld", [hero_id, world_id, shared])


func join(code: String, hero_id: String) -> Dictionary:
	return await _enter("Join", [code, hero_id])


func leave() -> void:
	_leaving = true
	if hub.is_ready():
		await hub.invoke("Leave")
	hub.close_now()


func invoke(target: String, arguments: Array = []) -> Dictionary:
	return await hub.invoke(target, arguments)


func send_input(move: Vector2, attack: bool, aim: Vector2, sprint: bool) -> bool:
	var input := {"x": move.x, "y": move.y, "attack": attack, "aim_x": aim.x, "aim_y": aim.y, "sprint": sprint}
	if same_input(_last_input, input):
		return false
	_last_input = input
	hub.send("Input", [move.x, move.y, attack, aim.x, aim.y, sprint])
	return true


static func same_input(first: Dictionary, second: Dictionary) -> bool:
	if first.is_empty() or second.is_empty():
		return false
	return absf(first["x"] - second["x"]) < 0.001 \
		and absf(first["y"] - second["y"]) < 0.001 \
		and first["attack"] == second["attack"] \
		and first["sprint"] == second["sprint"] \
		and absf(first["aim_x"] - second["aim_x"]) < AIM_TOLERANCE \
		and absf(first["aim_y"] - second["aim_y"]) < AIM_TOLERANCE


static func expand_monsters(known: Dictionary, snapshot: Dictionary) -> Array:
	if snapshot.get("full", false):
		known.clear()
	var gone: Variant = snapshot.get("gone")
	if gone is Array:
		for id: Variant in gone:
			known.erase(int(id))
	for monster: Dictionary in snapshot.get("monsters", []):
		known[int(monster["id"])] = monster
	return known.values()


func _enter(target: String, arguments: Array) -> Dictionary:
	var connection := await connect_hub()
	if not connection["ok"]:
		return connection
	var answer := await hub.invoke(target, arguments)
	if not answer["ok"]:
		return answer
	var welcome: Dictionary = answer["result"]
	if int(welcome.get("protocol", 0)) != PROTOCOL:
		hub.close_now()
		return {"ok": false, "error": OUTDATED}
	resume_token = str(welcome.get("resumeToken", ""))
	monsters.clear()
	_last_input = {}
	return {"ok": true, "result": welcome}


func _on_message(target: String, arguments: Array) -> void:
	match target:
		"Snapshot":
			if arguments.is_empty():
				return
			var snapshot: Dictionary = arguments[0]
			snapshot["monsters"] = expand_monsters(monsters, snapshot)
			if snapshot.get("newFloor") is Dictionary:
				resume_token = str(snapshot["newFloor"].get("resumeToken", resume_token))
			snapshot_received.emit(snapshot)
		"Closed":
			resume_token = ""
			closed.emit(str(arguments[0]) if not arguments.is_empty() else "The room closed.")


func _on_disconnected(reason: String) -> void:
	if not _leaving:
		closed.emit(reason if reason != "" else "The connection to the vault was lost.")


func _first_of(first: Signal, second: Signal) -> Array:
	var race := Race.new()
	first.connect(race.on_first, CONNECT_ONE_SHOT)
	second.connect(race.on_second, CONNECT_ONE_SHOT)
	await race.done
	if first.is_connected(race.on_first):
		first.disconnect(race.on_first)
	if second.is_connected(race.on_second):
		second.disconnect(race.on_second)
	return race.result


class Race:
	extends RefCounted
	signal done
	var result: Array = []

	func on_first() -> void:
		if result.is_empty():
			result = ["connected"]
			done.emit()

	func on_second(reason: String) -> void:
		if result.is_empty():
			result = ["disconnected", reason]
			done.emit()
