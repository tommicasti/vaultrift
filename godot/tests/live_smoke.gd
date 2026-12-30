extends Node

var failures := 0


func _ready() -> void:
	Session.set_server(OS.get_environment("VAULTRIFT_SERVER") if OS.get_environment("VAULTRIFT_SERVER") != "" else "http://localhost:5219")
	Session.forget_account()
	Session.room = Room.new()
	add_child(Session.room)
	var tag := str(Time.get_ticks_usec() % 1000000)
	var account := await Api.register("godot" + tag, "segreto123")
	check(account["ok"], "register: " + str(account.get("error", "")))
	check(Session.cookie.begins_with("vaultrift.account="), "the sign-in cookie is kept")
	var me := await Api.get_account()
	check(me["ok"] and str(Session.account.get("userName", "")) == "godot" + tag, "the cookie signs the next request")
	var classes := await Api.get_classes()
	check(classes["ok"] and Session.classes.size() >= 5, "classes arrive")
	var hero := await Api.create_hero("knight", "Casti")
	check(hero["ok"], "hero created: " + str(hero.get("error", "")))
	var world := await Api.create_overworld("")
	check(world["ok"], "world created: " + str(world.get("error", "")))
	var entered := await Session.room.create_overworld(str(hero["data"]["id"]), str(world["data"]["id"]), true)
	check(entered["ok"], "entered the world: " + str(entered.get("error", "")))
	if not entered["ok"]:
		_finish()
		return
	var welcome: Dictionary = entered["result"]
	check(welcome.get("map", []).size() == 60, "the zone map is 60 rows")
	check(welcome.get("overworld") is Dictionary and welcome["overworld"].get("neighbours") is Array, "neighbours arrive")
	var snapshot: Dictionary = await Session.room.snapshot_received
	check(snapshot.get("heroes", []).size() == 1, "a snapshot carries the hero")
	var start := _hero_x(snapshot)
	for i in range(30):
		Session.room.send_input(Vector2(1, 0) if i % 2 == 0 else Vector2(1, 0.001), false, Vector2(1, 0), false)
		await Session.room.snapshot_received
	var later: Dictionary = await Session.room.snapshot_received
	var moved := _hero_x(later) - start
	print("hero moved %.2f tiles" % moved)
	check(absf(moved) > 0.5 or _blocked(welcome), "the hero walks when told to")
	var crossed := false
	var started := Time.get_ticks_msec()
	var step := 0
	var last := Vector2.ZERO
	var side := 1.0
	var stuck := 0
	while Time.get_ticks_msec() - started < 40000 and not crossed:
		step += 1
		var heading := Vector2(0, 1) if stuck < 6 else Vector2(side, 0.2)
		if stuck > 30:
			stuck = 0
			side = -side
		Session.room.send_input(heading.normalized() if step % 2 == 0 else (heading + Vector2(0.002, 0)).normalized(), false, Vector2(0, 1), true)
		var next: Dictionary = await Session.room.snapshot_received
		if not next.get("heroes", []).is_empty():
			var here := Vector2(float(next["heroes"][0]["x"]), float(next["heroes"][0]["y"]))
			stuck = stuck + 1 if here.distance_to(last) < 0.05 else (stuck if stuck >= 6 else 0)
			if stuck >= 6 and here.y > last.y + 0.05:
				stuck = 0
			last = here
		if next.get("newFloor") is Dictionary:
			crossed = true
			var overworld: Dictionary = next["newFloor"]["overworld"]
			print("crossed into zone %d,%d" % [int(overworld["zoneX"]), int(overworld["zoneY"])])
	print("last position ", last)
	check(crossed, "walking south reaches the next zone")
	var answer := await Session.room.invoke("Ping", [42])
	check(answer["ok"] and int(answer["result"]) == 42, "invocations get answers")
	var refused := await Session.room.invoke("Travel", [99])
	check(not refused["ok"] and str(refused["error"]) != "", "server errors come back as text: " + str(refused.get("error", "")))
	await Session.room.leave()
	_finish()


func _hero_x(snapshot: Dictionary) -> float:
	return float(snapshot["heroes"][0]["x"])


func _blocked(_welcome: Dictionary) -> bool:
	return false


func check(condition: bool, label: String) -> void:
	if not condition:
		failures += 1
		printerr("FAIL: " + label)
	else:
		print("ok: " + label)


func _finish() -> void:
	print("live smoke: %s" % ("FAILED %d" % failures if failures > 0 else "passed"))
	get_tree().quit(1 if failures > 0 else 0)
