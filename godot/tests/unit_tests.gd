extends Node

var failures := 0
var passed := 0


func _ready() -> void:
	_protocol_tests()
	_room_tests()
	_prediction_tests()
	_dialogue_tests()
	_sound_tests()
	for test: Callable in extra_tests():
		test.call()
	print("unit tests: %d passed, %d failed" % [passed, failures])
	get_tree().quit(1 if failures > 0 else 0)


func extra_tests() -> Array[Callable]:
	return []


func check(condition: bool, label: String) -> void:
	if condition:
		passed += 1
	else:
		failures += 1
		printerr("FAIL: " + label)


func _protocol_tests() -> void:
	var handshake := SignalRProtocol.handshake()
	check(handshake.ends_with("\u001e"), "handshake ends with the record separator")
	check(SignalRProtocol.parse(handshake.trim_suffix("\u001e")).get("protocol") == "json", "handshake asks for json")
	var split := SignalRProtocol.split("{\"type\":6}\u001e{\"type\":1,\"target\":\"Snapshot\"}\u001e{\"type\"")
	check(split["records"].size() == 2, "split finds two whole records")
	check(split["rest"] == "{\"type\"", "split keeps the unfinished record")
	var invocation := SignalRProtocol.parse(SignalRProtocol.invocation("4", "Join", ["ABC", "id"]).trim_suffix("\u001e"))
	check(invocation["invocationId"] == "4" and invocation["target"] == "Join", "invocation carries id and target")
	var fire := SignalRProtocol.parse(SignalRProtocol.invocation("", "Input", [1]).trim_suffix("\u001e"))
	check(not fire.has("invocationId"), "a message without an answer has no id")
	check(SignalRProtocol.hub_message("An unexpected error occurred invoking 'Join' on the server. HubException: No open world has that code.") == "No open world has that code.", "hub errors are cleaned")


func _room_tests() -> void:
	var known := {}
	Room.expand_monsters(known, {"full": true, "monsters": [{"id": 1}, {"id": 2}]})
	check(known.size() == 2, "a full snapshot fills the monsters")
	Room.expand_monsters(known, {"monsters": [{"id": 3}], "gone": [1]})
	check(known.has(2) and known.has(3) and not known.has(1), "a partial snapshot adds and removes")
	Room.expand_monsters(known, {"full": true, "monsters": [{"id": 9}]})
	check(known.size() == 1 and known.has(9), "a full snapshot replaces everything")
	var input := {"x": 1.0, "y": 0.0, "attack": false, "aim_x": 0.0, "aim_y": 1.0, "sprint": false}
	var nudged := input.duplicate()
	nudged["aim_x"] = 0.01
	check(Room.same_input(input, nudged), "tiny aim changes are not sent")
	var attacking := input.duplicate()
	attacking["attack"] = true
	check(not Room.same_input(input, attacking), "attacking is a change")


func _prediction_tests() -> void:
	var rows := ["#####", "#...#", "#.o.#", "#...#", "#####"]
	var prediction := Prediction.new()
	prediction.tile_at = func(x: int, y: int) -> String:
		if y < 0 or y >= rows.size() or x < 0 or x >= rows[y].length():
			return ""
		return rows[y][x]
	prediction.reset(Vector2(1, 1))
	prediction.step(Vector2(-1, 0), 4.0, 1.0)
	check(prediction.position.x > 0.6 and prediction.position.x <= 1.0, "a wall stops the hero")
	prediction.reset(Vector2(1, 1))
	prediction.step(Vector2(1, 0), 1.0, 0.5)
	check(is_equal_approx(prediction.position.x, 1.5), "free ground lets the hero walk")
	prediction.reset(Vector2(1, 1))
	prediction.reconcile(Vector2(3, 3))
	check(prediction.position == Vector2(3, 3), "a far server position snaps")
	prediction.reset(Vector2(1, 1))
	prediction.reconcile(Vector2(1.5, 1))
	check(prediction.position.x > 1.0 and prediction.position.x < 1.5, "a near server position is blended")
	check(prediction.hits_wall(Vector2(2, 1.75)), "a tree trunk blocks")
	check(not prediction.hits_wall(Vector2(2.6, 1.6)), "beside the trunk is free")


func _dialogue_tests() -> void:
	for id in ["merchant", "altar"]:
		var graph := Dialogue.graph(id)
		check(not graph.is_empty(), "%s dialogue loads" % id)
		var found := Dialogue.problems(graph)
		check(found.is_empty(), "%s dialogue is whole: %s" % [id, ", ".join(found)])
	check(Dialogue.say("DLG_MERCHANT_PROGRESS", {"title": "Firewood", "count": 2, "needed": 8}) == "Firewood: 2 of 8 so far. Keep at it.", "lines fill in their words")
	var hello: Dictionary = Dialogue.graph("merchant")["nodes"]["hello"]
	var none := Dialogue.choices_at(hello, "None")
	check(none.any(func(choice: Dictionary) -> bool: return choice["text"] == "DLG_OPT_NEWS"), "without a quest the merchant has news")
	check(not none.any(func(choice: Dictionary) -> bool: return choice["text"] == "DLG_OPT_REPORT"), "without a quest there is nothing to report")
	var ready := Dialogue.choices_at(hello, "Ready")
	check(ready.any(func(choice: Dictionary) -> bool: return choice.get("do", "") == "turnIn"), "a ready quest can be turned in")
	var quests := [
		{"id": "a", "giver": "Merchant", "giverNear": true, "state": "Available"},
		{"id": "b", "giver": "Merchant", "giverNear": true, "state": "Ready"},
		{"id": "c", "giver": "Altar", "giverNear": true, "state": "Ready"},
		{"id": "d", "giver": "Merchant", "giverNear": false, "state": "Ready"},
	]
	check(Dialogue.quest_for(quests, "Merchant")["id"] == "b", "the ready quest of a near giver comes first")
	check(Dialogue.quest_for(quests, "Nobody").is_empty(), "no quest for an unknown giver")


func _sound_tests() -> void:
	for name in ["swing", "hit", "crit", "miss", "block", "hurt", "kill", "arrow", "spell", "break", "coins", "level", "fall"]:
		var stream := Sounds.build(name)
		check(stream.data.size() > 400, "%s makes a sound" % name)
