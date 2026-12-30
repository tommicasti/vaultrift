class_name WorldScreen
extends Node3D

const CELL := Models.CELL
const PITCH := deg_to_rad(52.0)
const MIN_DISTANCE := 16.0
const MAX_DISTANCE := 64.0
const POPUP_SECONDS := 0.9
const RARITY := {
	"Common": Color("d8d8d8"), "Rare": Color("4aa8ff"), "Epic": Color("b46aff"), "Legendary": Color("ffb84a"),
	"Exotic": Color("ff6a9a"), "Platinum": Color("e6f4ff"),
}
const PIECES := ["Floor", "Wall", "Door", "Roof", "Bed", "Chest", "Fire", "Bench", "Locker", "Rack", "Planter"]
const QUICK_KEYS := {KEY_Q: 0, KEY_R: 1, KEY_F: 2}
const PIECE_COLORS := {
	"Floor": Color("9a7a52"), "Wall": Color("8a6a46"), "Door": Color("6a4a2a"), "Roof": Color("7a3a2a"), "Bed": Color("b04a4a"),
	"Chest": Color("a8742a"), "Fire": Color("ff8a3a"), "Bench": Color("7a5a3a"), "Locker": Color("5a5a6a"), "Rack": Color("8a6a3a"),
	"Planter": Color("5a8a3a"),
}
const VOLLEY_BOLTS := 5
const VOLLEY_SPREAD := 0.32
const VOLLEY_REACH := 10.0
const BOSS_REACH := 16.0
const SITE_NAMES := {
	"Spawn": "", "Campfire": "Campfire", "Bed": "Bed", "Merchant": "Merchant", "Deposit": "Deposit", "PowerStone": "Power stone",
	"Altar": "Altar", "Dungeon": "Dungeon", "Rift": "Rift", "Shrine": "Shrine",
}

var _main: Node
var _welcome: Dictionary
var _hero_id := 0
var _terrain := Terrain.new()
var _camera := Camera3D.new()
var _sun := DirectionalLight3D.new()
var _environment := WorldEnvironment.new()
var _hud := Hud.new()
var _prediction := Prediction.new()
var _heroes := {}
var _hero_views := {}
var _monsters := {}
var _monster_views := {}
var _labels := {}
var _items := {}
var _projectiles := {}
var _sites := Node3D.new()
var _pieces := Node3D.new()
var _markers := Node3D.new()
var _ghost := MeshInstance3D.new()
var _weather: GPUParticles3D
var _building: Dictionary = {}
var _chests := {}
var _telegraphs: Array = []
var _talking := ""
var _popups: Array = []
var _yaw := 0.0
var _distance := 30.0
var _dragging := false
var _speed := 4.0
var _sprint_factor := 1.5
var _hero_state: Dictionary = {}
var _party: Array = []
var _resources: Array = []
var _leaving := false


func _init(main: Node) -> void:
	_main = main


func _ready() -> void:
	add_child(_terrain)
	add_child(_sites)
	add_child(_pieces)
	add_child(_markers)
	_ghost.mesh = BoxMesh.new()
	_ghost.visible = false
	var ghost_material := StandardMaterial3D.new()
	ghost_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ghost_material.albedo_color = Color(0.4, 1.0, 0.5, 0.45)
	ghost_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_ghost.material_override = ghost_material
	add_child(_ghost)
	_weather = _make_weather()
	add_child(_weather)
	add_child(_camera)
	_camera.current = true
	_camera.fov = 50.0
	_camera.far = 600.0
	_sun.rotation = Vector3(deg_to_rad(-55), deg_to_rad(35), 0)
	_sun.shadow_enabled = true
	_sun.directional_shadow_max_distance = 120.0
	add_child(_sun)
	_environment.environment = _make_environment()
	add_child(_environment)
	add_child(_hud)
	_hud.leave_requested.connect(_leave)
	_hud.backpack.action.connect(_act)
	_hud.stations.action.connect(_act)
	_hud.dialogue.command.connect(_on_dialogue)
	Session.room.snapshot_received.connect(_on_snapshot)
	Session.room.closed.connect(_on_closed)
	_prediction.tile_at = _terrain.tile_at
	_enter_floor(Session.welcome)


func _exit_tree() -> void:
	if Session.room.snapshot_received.is_connected(_on_snapshot):
		Session.room.snapshot_received.disconnect(_on_snapshot)
	if Session.room.closed.is_connected(_on_closed):
		Session.room.closed.disconnect(_on_closed)


func _enter_floor(welcome: Dictionary) -> void:
	_welcome = welcome
	_hero_id = int(welcome.get("heroId", 0))
	_speed = float(welcome.get("currentSpeed", welcome.get("heroSpeed", 4.0)))
	_sprint_factor = float(welcome.get("sprintFactor", 1.5))
	_prediction.radius = float(welcome.get("heroRadius", 0.35))
	var overworld: Variant = welcome.get("overworld")
	_prediction.outdoor = overworld is Dictionary and not (overworld as Dictionary).get("biomes", []).is_empty()
	_resources = overworld.get("resources", []) if overworld is Dictionary and overworld.get("resources") is Array else []
	_terrain.build(welcome)
	_hud.minimap.set_map(_terrain.map, _terrain.biomes)
	_hud.minimap.sites = overworld.get("sites", []) if overworld is Dictionary else []
	_clear_actors()
	_build_sites(overworld if overworld is Dictionary else {})
	_build_pieces(overworld.get("pieces", []) if overworld is Dictionary and overworld.get("pieces") is Array else [])
	_build_markers(welcome)
	_building = {}
	_ghost.visible = false
	_hud.set_build("")
	_set_items(welcome.get("items", []))
	_party = welcome.get("party", [])
	_hero_state = welcome.get("hero", {})
	var player: Dictionary = _hero_state.get("player", {})
	_prediction.reset(Vector2(float(player.get("x", 0)), float(player.get("y", 0))))
	_hud.set_code(str(welcome.get("roomCode", "")), welcome.get("isShared", false))
	_hud.set_hero(_hero_state, _zone_text(overworld))
	_hud.set_actions(_hero_state)
	_apply_light()


func _process(delta: float) -> void:
	if _leaving:
		return
	var move := _move_vector()
	var sprint := Input.is_action_pressed("sprint")
	var aim := _aim_vector()
	var attack := not _hud.menu_open() and _building.is_empty() and Input.is_action_pressed("attack")
	_prediction.step(move, _speed * (_sprint_factor if sprint else 1.0), delta)
	Session.room.send_input(move, attack, aim, sprint)
	var me: Actor = _heroes.get(_hero_id)
	if me:
		var at := _prediction.position
		var facing := atan2(aim.x, aim.y) if attack else (atan2(move.x, move.y) if move != Vector2.ZERO else me.facing)
		me.place(Models.tile_to_world(at.x, at.y), facing)
		me.position = Models.tile_to_world(at.x, at.y)
		me.moving = move != Vector2.ZERO
	_follow_camera()
	_update_minimap()
	_update_ghost()
	_update_labels()
	_update_popups(delta)
	_update_telegraphs()
	_update_boss()
	for item: Node3D in _items.values():
		item.rotate_y(delta * 1.5)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		if _hud.dialogue.visible and event.keycode == KEY_ESCAPE:
			_hud.dialogue.visible = false
			return
		_on_key(event.keycode)
	elif event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_RIGHT:
			_dragging = event.pressed
		elif event.button_index == MOUSE_BUTTON_LEFT and event.pressed and not _building.is_empty():
			_place()
		elif event.button_index == MOUSE_BUTTON_WHEEL_UP and event.pressed:
			_distance = clampf(_distance - 3.0, MIN_DISTANCE, MAX_DISTANCE)
		elif event.button_index == MOUSE_BUTTON_WHEEL_DOWN and event.pressed:
			_distance = clampf(_distance + 3.0, MIN_DISTANCE, MAX_DISTANCE)
	elif event is InputEventMouseMotion and _dragging:
		_yaw -= event.relative.x * 0.008


func _on_key(key: Key) -> void:
	if key == KEY_M and _welcome.get("overworld") is Dictionary:
		_hud.world_map.visible = not _hud.world_map.visible
		if _hud.world_map.visible:
			_hud.world_map.show_world(_welcome["overworld"])
		return
	if key == KEY_ESCAPE:
		if _hud.backpack.visible or _hud.stations.visible or _hud.world_map.visible:
			_hud.backpack.visible = false
			_hud.stations.visible = false
			_hud.world_map.visible = false
		elif not _building.is_empty():
			_stop_building()
		else:
			_hud.toggle_menu()
		return
	if key == KEY_TAB or key == KEY_I:
		_hud.stations.visible = false
		_hud.backpack.visible = not _hud.backpack.visible
		if _hud.backpack.visible:
			_hud.backpack.show_state(_hero_state)
		return
	if _hud.menu_open():
		return
	var outdoors: bool = _welcome.get("overworld") is Dictionary
	if not _building.is_empty():
		if key >= KEY_1 and key <= KEY_9:
			_building["kind"] = PIECES[int(key - KEY_1)]
		elif key == KEY_0:
			_building["kind"] = PIECES[9]
		elif key == KEY_Q or key == KEY_E:
			var index := PIECES.find(str(_building["kind"]))
			_building["kind"] = PIECES[(index + (1 if key == KEY_E else PIECES.size() - 1)) % PIECES.size()]
		elif key == KEY_R:
			_building["rotation"] = (int(_building["rotation"]) + 1) % 4
		elif key == KEY_ENTER or key == KEY_KP_ENTER:
			_place()
		elif key == KEY_DELETE or key == KEY_BACKSPACE:
			_dismantle()
		elif key == KEY_C:
			_stop_building()
		_show_build_help()
		return
	if key >= KEY_1 and key <= KEY_4:
		_act("SelectSpell", [int(key - KEY_1)])
	elif key == KEY_E:
		_act("Ability", [])
	elif QUICK_KEYS.has(key):
		_act("UseQuickSlot", [QUICK_KEYS[key]])
	elif key == KEY_X and outdoors:
		if StationPanel.has_station(_hero_state):
			_hud.stations.show_state(_hero_state)
			_hud.stations.visible = true
		else:
			_hud.note("Nothing to use here.")
	elif key == KEY_B and outdoors:
		var here: Variant = _hero_state.get("overworld")
		if here is Dictionary and here.get("atBed", false):
			_act("Rest", [])
		else:
			_hud.note("Rest at a bed or a campfire.")
	elif key == KEY_G and outdoors:
		var here: Variant = _hero_state.get("overworld")
		if here is Dictionary and here.get("atDeposit", false):
			_hud.stations.show_deposit(_hero_state)
			_hud.stations.visible = true
		else:
			_hud.note("The deposit is at your home camp.")
	elif key == KEY_Z and outdoors:
		_act("UsePower", [])
	elif key == KEY_C and outdoors and not (_welcome["overworld"] as Dictionary).get("dungeon") is Dictionary:
		_building = {"kind": "Wall", "rotation": 0}
		_show_build_help()


func _move_vector() -> Vector2:
	if _hud.menu_open():
		return Vector2.ZERO
	var input := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	if input == Vector2.ZERO:
		return Vector2.ZERO
	var forward := Vector2(-sin(_yaw), -cos(_yaw))
	var right := Vector2(cos(_yaw), -sin(_yaw))
	var move := right * input.x - forward * input.y
	return move.normalized()


func _aim_vector() -> Vector2:
	var mouse := get_viewport().get_mouse_position()
	var origin := _camera.project_ray_origin(mouse)
	var direction := _camera.project_ray_normal(mouse)
	if absf(direction.y) < 0.0001:
		return Vector2(0, 1)
	var t := -origin.y / direction.y
	var point := Models.world_to_tile(origin + direction * t)
	var aim := point - _prediction.position
	return aim.normalized() if aim.length() > 0.01 else Vector2(0, 1)


func _follow_camera() -> void:
	var focus := Models.tile_to_world(_prediction.position.x, _prediction.position.y, 1.5)
	var back := Vector3(sin(_yaw), 0, cos(_yaw)) * _distance * cos(PITCH)
	_camera.position = focus + back + Vector3(0, _distance * sin(PITCH), 0)
	_camera.look_at(focus, Vector3.UP)
	_sun.position = focus
	if _weather.emitting:
		_weather.position = focus + Vector3(0, 30, 0)


func _update_minimap() -> void:
	_hud.minimap.hero = _prediction.position
	_hud.minimap.allies.clear()
	for id: int in _hero_views.keys():
		if id != _hero_id:
			_hud.minimap.allies.append(Vector2(float(_hero_views[id]["x"]), float(_hero_views[id]["y"])))
	_hud.minimap.monsters.clear()
	for view: Dictionary in _monster_views.values():
		_hud.minimap.monsters.append(Vector2(float(view["x"]), float(view["y"])))
	_hud.minimap.queue_redraw()


func _on_snapshot(snapshot: Dictionary) -> void:
	if snapshot.get("newFloor") is Dictionary:
		_enter_floor(snapshot["newFloor"])
	if snapshot.get("hero") is Dictionary:
		_hero_state = snapshot["hero"]
		_hud.set_hero(_hero_state, "")
		if _hud.backpack.visible:
			_hud.backpack.show_state(_hero_state)
		_refresh_station()
		_hud.set_actions(_hero_state)
		if not _building.is_empty():
			_show_build_help()
		_apply_light()
		_apply_weather()
	if snapshot.get("pieces") is Array:
		_build_pieces(snapshot["pieces"])
	if snapshot.get("party") is Array:
		_party = snapshot["party"]
	if snapshot.get("items") is Array:
		_set_items(snapshot["items"])
	_update_heroes(snapshot.get("heroes", []))
	_update_monsters(snapshot.get("monsters", []))
	_update_projectiles(snapshot.get("projectiles", []))
	for event: Dictionary in snapshot.get("events", []):
		_on_event(event)
	_hud.set_party(_party, _hero_views, _hero_id)


func _update_heroes(views: Array) -> void:
	var seen := {}
	for view: Dictionary in views:
		var id := int(view["id"])
		seen[id] = true
		_hero_views[id] = view
		var actor: Actor = _heroes.get(id)
		if actor == null:
			actor = _make_hero(view)
		var at := Vector2(float(view["x"]), float(view["y"]))
		if id == _hero_id:
			_prediction.reconcile(at)
		else:
			actor.place(Models.tile_to_world(at.x, at.y), float(view.get("facing", 0.0)))
			actor.moving = view.get("moving", false)
		actor.visible = not view.get("invisible", false) or id == _hero_id
		if view.get("dead", false):
			actor.die()
		elif actor.dead:
			actor.revive()
	for id: int in _heroes.keys():
		if not seen.has(id):
			_heroes[id].queue_free()
			_heroes.erase(id)
			_hero_views.erase(id)
			_drop_label(id, "hero")


func _make_hero(view: Dictionary) -> Actor:
	var actor := Actor.new()
	actor.setup(Models.hero_model(str(view.get("classId", "knight"))), Models.HERO_HEIGHT)
	add_child(actor)
	actor.place(Models.tile_to_world(float(view["x"]), float(view["y"])), float(view.get("facing", 0.0)))
	_heroes[int(view["id"])] = actor
	return actor


func _update_monsters(views: Array) -> void:
	var seen := {}
	for view: Dictionary in views:
		var id := int(view["id"])
		seen[id] = true
		_monster_views[id] = view
		var actor: Actor = _monsters.get(id)
		if actor == null:
			var made := Models.monster_model(str(view.get("kind", "")))
			actor = Actor.new()
			actor.setup(made, float(made.get("height", 2.5)))
			add_child(actor)
			_monsters[id] = actor
		actor.place(Models.tile_to_world(float(view["x"]), float(view["y"])), float(view.get("facing", 0.0)))
		actor.moving = view.get("moving", false)
	for id: int in _monsters.keys():
		if not seen.has(id):
			_remove_monster(id, 0.0)


func _remove_monster(id: int, after: float) -> void:
	var actor: Actor = _monsters.get(id)
	_monsters.erase(id)
	_monster_views.erase(id)
	_drop_label(id, "monster")
	if actor == null:
		return
	if after <= 0.0:
		actor.queue_free()
	else:
		get_tree().create_timer(after).timeout.connect(actor.queue_free)


func _update_projectiles(views: Array) -> void:
	var seen := {}
	for view: Dictionary in views:
		var id := int(view["id"])
		seen[id] = true
		var shot: MeshInstance3D = _projectiles.get(id)
		if shot == null:
			shot = MeshInstance3D.new()
			var mesh := SphereMesh.new()
			mesh.radius = 0.35
			mesh.height = 0.7
			shot.mesh = mesh
			var material := StandardMaterial3D.new()
			material.emission_enabled = true
			material.emission = Color("ffd27a")
			material.albedo_color = Color("ffd27a")
			shot.material_override = material
			add_child(shot)
			_projectiles[id] = shot
		shot.position = Models.tile_to_world(float(view["x"]), float(view["y"]), 1.6)
	for id: int in _projectiles.keys():
		if not seen.has(id):
			_projectiles[id].queue_free()
			_projectiles.erase(id)


func _set_items(views: Array) -> void:
	for item: Node3D in _items.values():
		item.queue_free()
	_items.clear()
	for view: Dictionary in views:
		var gem := MeshInstance3D.new()
		var mesh := PrismMesh.new()
		mesh.size = Vector3(0.9, 1.2, 0.9)
		gem.mesh = mesh
		var material := StandardMaterial3D.new()
		var item: Dictionary = view.get("item", {})
		var color: Color = RARITY.get(str(item.get("rarity", "Common")), Color.WHITE)
		material.albedo_color = color
		material.emission_enabled = true
		material.emission = color * 0.6
		gem.material_override = material
		gem.position = Models.tile_to_world(float(view["x"]), float(view["y"]), 0.9)
		add_child(gem)
		_items[int(view["id"])] = gem


func _on_event(event: Dictionary) -> void:
	var type := str(event.get("type", ""))
	var hero := int(event.get("heroId", -1)) if event.get("heroId") != null else -1
	var monster := int(event.get("monsterId", -1)) if event.get("monsterId") != null else -1
	match type:
		"HeroSwung":
			if _heroes.has(hero):
				_heroes[hero].act("attack", 0.45)
			if hero == _hero_id:
				var hero_class := str(_welcome.get("classId", ""))
				Sounds.play("arrow" if hero_class == "ranger" else ("spell" if hero_class == "mage" else "swing"))
		"MerchantGreeted":
			if hero == _hero_id and _welcome.get("overworld") is Dictionary and not _hud.dialogue.visible:
				_talk("merchant")
		"BossMoveTelegraphed":
			_add_telegraph(event)
		"BossMoveLanded":
			Sounds.play("break", 1.3)
		"MonsterWindup":
			if _monsters.has(monster):
				_monsters[monster].act("attack", 0.6)
		"MonsterHit":
			if _monsters.has(monster):
				_monsters[monster].act("hit", 0.3)
				var amount := "miss" if event.get("missed", false) else str(int(event.get("amount", 0)))
				if hero == _hero_id:
					Sounds.play("miss" if event.get("missed", false) else ("crit" if event.get("critical", false) else "hit"))
				_popup(_monsters[monster].position, amount, Color("ffd24a") if event.get("critical", false) else Color.WHITE)
		"HeroHit":
			if _heroes.has(hero):
				_heroes[hero].act("hit", 0.3)
				var text := "miss" if event.get("missed", false) else "-%d" % int(event.get("amount", 0))
				if hero == _hero_id:
					Sounds.play("miss" if event.get("missed", false) else ("block" if event.get("blocked", false) else "hurt"))
				_popup(_heroes[hero].position, text, Color("ff6a5a"))
		"MonsterSlain":
			var name := str(_monster_views.get(monster, {}).get("name", "A monster"))
			if _monsters.has(monster):
				_monsters[monster].die()
				_remove_monster(monster, 1.4)
			if hero == _hero_id:
				_hud.note("%s slain." % name)
				Sounds.play("kill")
		"HeroRewarded":
			if hero == _hero_id:
				var experience := int(event.get("experience", 0)) if event.get("experience") != null else 0
				if experience > 0:
					_popup(_heroes[hero].position if _heroes.has(hero) else Vector3.ZERO, "+%d XP" % experience, UiKit.EXPERIENCE)
				if event.get("levels") != null and int(event["levels"]) > 0:
					_hud.note("Level up! You gained stat points.")
					Sounds.play("level")
			elif event.get("levels") != null and int(event["levels"]) > 0:
				_hud.note("%s levelled up!" % str(_hero_views.get(hero, {}).get("name", "A hero")))
		"LootPickedUp":
			if hero == _hero_id:
				_hud.note("Picked up %s." % str(event.get("itemName", "an item")))
				Sounds.play("coins")
		"HeroFell":
			if _heroes.has(hero):
				_heroes[hero].die()
			if hero == _hero_id:
				_hud.note("You fell.")
				Sounds.play("fall")
		"HeroRespawned":
			if _heroes.has(hero):
				_heroes[hero].revive()
		"BackpackFull":
			if hero == _hero_id:
				_hud.note("Your backpack is full.")
		"TilesChanged", "ObstacleBroken":
			if type == "ObstacleBroken":
				Sounds.play("break")
			var symbol := str(event.get("tile", ".")) if event.get("tile") != null else "."
			for tile: Array in event.get("tiles", []):
				_terrain.set_tile(int(tile[0]), int(tile[1]), symbol)
			_terrain.rebuild_center(_resources)
			_hud.minimap.set_map(_terrain.map, _terrain.biomes)
		"ChestLooted", "MimicSprang":
			var chest := int(event.get("chestId", -1)) if event.get("chestId") != null else -1
			if _chests.has(chest):
				_chests[chest].queue_free()
				_chests.erase(chest)
			if hero == _hero_id and type == "ChestLooted":
				_hud.note("The chest held %d coins." % int(event.get("amount", 0)))
				Sounds.play("coins")
			elif hero == _hero_id:
				_hud.note("It was a mimic!")
		"StairsUnsealed":
			_hud.note("The stairs are open.")
			var stairs: Variant = _welcome.get("stairs")
			if stairs is Dictionary:
				stairs["isOpen"] = true
				_build_markers(_welcome)
		"BossPhaseChanged", "BossEnraged":
			_hud.note("The boss grows stronger!")


func _popup(at: Vector3, text: String, color: Color) -> void:
	var label := Label3D.new()
	label.text = text
	label.modulate = color
	label.outline_size = 10
	label.font_size = 64
	label.pixel_size = 0.02
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.no_depth_test = true
	label.position = at + Vector3(0, 4.0, 0)
	add_child(label)
	_popups.append({"node": label, "left": POPUP_SECONDS})


func _update_popups(delta: float) -> void:
	for popup: Dictionary in _popups.duplicate():
		popup["left"] -= delta
		var node: Label3D = popup["node"]
		node.position.y += delta * 2.5
		node.modulate.a = clampf(popup["left"] / POPUP_SECONDS, 0.0, 1.0)
		if popup["left"] <= 0.0:
			node.queue_free()
			_popups.erase(popup)


func _update_labels() -> void:
	for id: int in _monsters.keys():
		var view: Dictionary = _monster_views.get(id, {})
		var actor: Actor = _monsters[id]
		_place_label(id, "monster", actor, str(view.get("name", "")) + ("  Lv %d" % int(view.get("level", 1))), float(view.get("health", 0)), float(view.get("maxHealth", 1)), RARITY.get(str(view.get("rarity", "Common")), Color.WHITE), view.get("isBoss", false))
	for id: int in _heroes.keys():
		if id == _hero_id:
			continue
		var view: Dictionary = _hero_views.get(id, {})
		_place_label(id, "hero", _heroes[id], "%s  Lv %d" % [view.get("name", ""), int(view.get("level", 1))], float(view.get("health", 0)), float(view.get("maxHealth", 1)), UiKit.TEXT, false)


func _place_label(id: int, kind: String, actor: Actor, text: String, health: float, max_health: float, color: Color, boss: bool) -> void:
	var key := "%s%d" % [kind, id]
	var entry: Dictionary = _labels.get(key, {})
	if entry.is_empty():
		var name := UiKit.label("", 13, color)
		name.add_theme_color_override("font_outline_color", Color.BLACK)
		name.add_theme_constant_override("outline_size", 5)
		name.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		var bar := UiKit.bar(UiKit.HEALTH, 90 if boss else 46, 6 if boss else 5)
		_hud.overlay.add_child(name)
		_hud.overlay.add_child(bar)
		entry = {"name": name, "bar": bar}
		_labels[key] = entry
	var name_label: Label = entry["name"]
	var bar_node: ProgressBar = entry["bar"]
	var head := actor.position + Vector3(0, actor.height + 0.6, 0)
	var feet := actor.position
	var hidden := _camera.is_position_behind(head) or actor.dead
	name_label.visible = not hidden
	bar_node.visible = not hidden
	if hidden:
		return
	name_label.text = text
	name_label.size = Vector2.ZERO
	var top := _camera.unproject_position(head)
	name_label.position = top - Vector2(name_label.get_combined_minimum_size().x * 0.5, 18)
	bar_node.max_value = maxf(1.0, max_health)
	bar_node.value = health
	var bottom := _camera.unproject_position(feet)
	var drop := _camera.unproject_position(feet + Vector3(0, 0, 0)).distance_to(_camera.unproject_position(feet + _camera.global_basis.y * -1.2))
	bar_node.position = bottom + Vector2(-bar_node.custom_minimum_size.x * 0.5, drop)


func _drop_label(id: int, kind: String) -> void:
	var key := "%s%d" % [kind, id]
	if not _labels.has(key):
		return
	for node: Control in _labels[key].values():
		node.queue_free()
	_labels.erase(key)


func _build_sites(overworld: Dictionary) -> void:
	for child in _sites.get_children():
		child.queue_free()
	for site: Dictionary in overworld.get("sites", []):
		var kind := str(site.get("kind", ""))
		var at := Models.tile_to_world(float(site["x"]), float(site["y"]))
		var marker := _site_marker(kind)
		marker.position = at
		_sites.add_child(marker)
		var title: String = SITE_NAMES.get(kind, kind)
		if title != "":
			var label := Label3D.new()
			label.text = title
			label.font_size = 48
			label.pixel_size = 0.02
			label.outline_size = 8
			label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
			label.position = at + Vector3(0, 5.5, 0)
			_sites.add_child(label)


func _build_pieces(pieces: Array) -> void:
	for child in _pieces.get_children():
		child.queue_free()
	for piece: Dictionary in pieces:
		var block := MeshInstance3D.new()
		var mesh := BoxMesh.new()
		var kind := str(piece.get("kind", "Floor"))
		var tall := 0.3 if kind == "Floor" else (CELL * 0.9 if kind in ["Wall", "Door"] else (0.4 if kind == "Roof" else 1.4))
		mesh.size = Vector3(CELL * 0.95, tall, CELL * (0.3 if kind in ["Wall", "Door"] else 0.95))
		block.mesh = mesh
		block.material_override = _flat(PIECE_COLORS.get(kind, Color("9a7a52")))
		var height := CELL * 0.9 + 0.2 if kind == "Roof" else tall * 0.5
		block.position = Models.tile_to_world(float(piece["x"]), float(piece["y"]), height)
		block.rotation.y = -int(piece.get("rotation", 0)) * PI * 0.5
		_pieces.add_child(block)


func _build_markers(welcome: Dictionary) -> void:
	for child in _markers.get_children():
		child.queue_free()
	_chests.clear()
	for chest: Dictionary in welcome.get("chests", []) if welcome.get("chests") is Array else []:
		var box := MeshInstance3D.new()
		var mesh := BoxMesh.new()
		mesh.size = Vector3(2.0, 1.4, 1.4)
		box.mesh = mesh
		box.material_override = _flat(Color("a8742a"))
		box.position = Models.tile_to_world(float(chest["x"]), float(chest["y"]), 0.7)
		_markers.add_child(box)
		_chests[int(chest["id"])] = box
	var stairs: Variant = welcome.get("stairs")
	if stairs is Dictionary:
		var root := Node3D.new()
		root.position = Models.tile_to_world(float(stairs["x"]), float(stairs["y"]))
		for step in range(4):
			var stair := MeshInstance3D.new()
			var mesh := BoxMesh.new()
			mesh.size = Vector3(CELL * 0.9, 0.25, CELL * 0.22)
			stair.mesh = mesh
			stair.material_override = _flat(Color("8a8070") if stairs.get("isOpen", false) else Color("4a4450"))
			stair.position = Vector3(0, -0.1 - step * 0.25, -CELL * 0.33 + step * CELL * 0.22)
			root.add_child(stair)
		var label := Label3D.new()
		label.text = "Stairs down" if stairs.get("isOpen", false) else "Sealed stairs"
		label.font_size = 48
		label.pixel_size = 0.02
		label.outline_size = 8
		label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		label.position = Vector3(0, 3.5, 0)
		root.add_child(label)
		_markers.add_child(root)


func _site_marker(kind: String) -> Node3D:
	if kind == "Merchant":
		var merchant := Actor.new()
		merchant.setup(Models.merchant_model(), Models.HERO_HEIGHT)
		return merchant
	var root := Node3D.new()
	var mesh := MeshInstance3D.new()
	match kind:
		"Campfire":
			var logs := CylinderMesh.new()
			logs.top_radius = 1.1
			logs.bottom_radius = 1.3
			logs.height = 0.5
			mesh.mesh = logs
			mesh.material_override = _flat(Color("6a4a32"))
			var light := OmniLight3D.new()
			light.light_color = Color("ffb060")
			light.light_energy = 3.0
			light.omni_range = 18.0
			light.position = Vector3(0, 2, 0)
			root.add_child(light)
			var flame := MeshInstance3D.new()
			var cone := CylinderMesh.new()
			cone.top_radius = 0.0
			cone.bottom_radius = 0.8
			cone.height = 1.8
			flame.mesh = cone
			var glow := StandardMaterial3D.new()
			glow.albedo_color = Color("ffa040")
			glow.emission_enabled = true
			glow.emission = Color("ff8020")
			glow.emission_energy_multiplier = 2.0
			flame.material_override = glow
			flame.position = Vector3(0, 1.2, 0)
			root.add_child(flame)
		"Dungeon", "Rift":
			var arch := BoxMesh.new()
			arch.size = Vector3(4.5, 4.5, 1.2)
			mesh.mesh = arch
			mesh.material_override = _flat(Color("2a2438") if kind == "Dungeon" else Color("7a3aff"))
			mesh.position = Vector3(0, 2.25, 0)
		"Deposit":
			var chest := BoxMesh.new()
			chest.size = Vector3(2.2, 1.4, 1.4)
			mesh.mesh = chest
			mesh.material_override = _flat(Color("8a5a2a"))
			mesh.position = Vector3(0, 0.7, 0)
		"Bed":
			var bed := BoxMesh.new()
			bed.size = Vector3(1.8, 0.7, 3.2)
			mesh.mesh = bed
			mesh.material_override = _flat(Color("b04a4a"))
			mesh.position = Vector3(0, 0.35, 0)
		"Spawn":
			return root
		_:
			var stone := CylinderMesh.new()
			stone.top_radius = 0.7
			stone.bottom_radius = 1.0
			stone.height = 3.2
			mesh.mesh = stone
			mesh.material_override = _flat(Color("8fe6ff") if kind == "Shrine" else Color("9a948c"))
			mesh.position = Vector3(0, 1.6, 0)
	root.add_child(mesh)
	return root


func _flat(color: Color) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = 0.85
	return material


func _clear_actors() -> void:
	for actor: Node in _heroes.values():
		actor.queue_free()
	for actor: Node in _monsters.values():
		actor.queue_free()
	for shot: Node in _projectiles.values():
		shot.queue_free()
	_heroes.clear()
	_monsters.clear()
	_projectiles.clear()
	_hero_views.clear()
	_monster_views.clear()
	for key: String in _labels.keys():
		for node: Control in _labels[key].values():
			node.queue_free()
	_labels.clear()


func _zone_text(overworld: Variant) -> String:
	if not (overworld is Dictionary):
		return str(_welcome.get("biome", "")).capitalize()
	var dungeon: Variant = overworld.get("dungeon")
	if dungeon is Dictionary:
		return "%s · floor %d of %d" % [dungeon.get("name", ""), int(dungeon.get("floor", 1)), int(dungeon.get("floors", 1))]
	for zone: Dictionary in overworld.get("zones", []):
		if int(zone["x"]) == int(overworld.get("zoneX", -1)) and int(zone["y"]) == int(overworld.get("zoneY", -1)):
			return "%s · level %d" % [str(zone.get("biome", "")).capitalize(), int(zone.get("level", 1))]
	return "Level %d" % int(overworld.get("level", 1))


func _make_environment() -> Environment:
	var environment := Environment.new()
	environment.background_mode = Environment.BG_COLOR
	environment.background_color = Color("9cc4e8")
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color("b8c4d8")
	environment.ambient_light_energy = 0.45
	environment.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	environment.fog_enabled = true
	environment.fog_light_color = Color("c8d8e8")
	environment.fog_density = 0.0008
	return environment


func _apply_light() -> void:
	var overworld: Variant = _hero_state.get("overworld")
	var night: bool = overworld is Dictionary and overworld.get("isNight", false)
	var dungeon: bool = _welcome.get("overworld") is Dictionary and _welcome["overworld"].get("dungeon") is Dictionary
	var environment := _environment.environment
	if dungeon:
		environment.background_color = Color("120f18")
		environment.ambient_light_color = Color("6a6080")
		environment.fog_light_color = Color("181420")
		_sun.light_energy = 0.15
	elif night:
		environment.background_color = Color("1a2240")
		environment.ambient_light_color = Color("5a6aa0")
		environment.fog_light_color = Color("1a2240")
		_sun.light_energy = 0.18
		_sun.light_color = Color("9ab0ff")
	else:
		environment.background_color = Color("9cc4e8")
		environment.ambient_light_color = Color("b8c4d8")
		environment.fog_light_color = Color("c8d8e8")
		_sun.light_energy = 1.0
		_sun.light_color = Color("fff2dc")


func _act(target: String, arguments: Array) -> void:
	if target == "talk_altar":
		_hud.stations.visible = false
		_talk("altar")
		return
	var answer := await Session.room.invoke(target, arguments)
	if not answer["ok"]:
		_hud.note(str(answer["error"]))
		return
	var result: Variant = answer["result"]
	if not (result is Dictionary):
		return
	if result.get("hero") is Dictionary:
		_hero_state = result["hero"]
		_hud.set_hero(_hero_state, "")
		_hud.set_actions(_hero_state)
		if _hud.backpack.visible:
			_hud.backpack.show_state(_hero_state)
		_refresh_station()
	if result.get("message") != null and str(result["message"]) != "":
		_hud.note(str(result["message"]))
	if result.get("error") != null and str(result["error"]) != "":
		_hud.note(str(result["error"]))
	for event: Dictionary in result.get("events", []) if result.get("events") is Array else []:
		var message := _turn_message(event)
		if message != "":
			_hud.note(message)


func _turn_message(event: Dictionary) -> String:
	match str(event.get("type", "")):
		"PotionUsed", "ItemUsed":
			return "Used %s." % str(event.get("itemName", "the item")) if event.get("itemName") != null else ""
		"SpellLearned":
			return "Spell learned."
		"LevelUp":
			return "Level up!"
		"NotEnoughMana":
			return "Not enough mana."
		"AbilityNotReady":
			return "Your ability is not ready yet."
		"AbilityUsed":
			return "Ability unleashed."
		"UseRejected":
			return "You cannot use that right now."
	var type := str(event.get("type", ""))
	if type.ends_with("Rejected"):
		return "That did not work."
	return ""


func _talk(id: String) -> void:
	var here: Variant = _hero_state.get("overworld")
	var quests: Variant = here.get("quests") if here is Dictionary else null
	var words := {}
	if here is Dictionary and here.get("altar") is Dictionary:
		words["boss"] = here["altar"].get("bossName", "")
	_talking = id
	_hud.dialogue.open(id, Dialogue.quest_for(quests, "Merchant" if id == "merchant" else "Altar"), words)


func _on_dialogue(command: String) -> void:
	var here: Variant = _hero_state.get("overworld")
	var quests: Variant = here.get("quests") if here is Dictionary else null
	var giver := "Merchant" if _talking == "merchant" else "Altar"
	match command:
		"trade":
			_hud.backpack.show_state(_hero_state)
			_hud.backpack.visible = true
		"summon":
			_act("Summon", [])
		"accept", "turnIn":
			var quest := Dialogue.quest_for(quests, giver)
			if not quest.is_empty():
				_act("AcceptQuest" if command == "accept" else "TurnInQuest", [str(quest["id"])])


func _add_telegraph(event: Dictionary) -> void:
	var move := str(event.get("ability", ""))
	var from := Vector2(float(event.get("x", 0)), float(event.get("y", 0)))
	var to := Vector2(float(event.get("toX", from.x)), float(event.get("toY", from.y)))
	var radius := float(event.get("radius", 1.0)) if event.get("radius") != null else 1.0
	var seconds := float(event.get("seconds", 1.0)) if event.get("seconds") != null else 1.0
	var root := Node3D.new()
	add_child(root)
	var fills: Array[MeshInstance3D] = []
	match move:
		"Slam":
			root.position = Models.tile_to_world(to.x, to.y, 0.06)
			root.add_child(_disc(radius * CELL, 0.25))
			var fill := _disc(radius * CELL, 0.5)
			root.add_child(fill)
			fills.append(fill)
		"Charge":
			var middle := (from + to) * 0.5
			root.position = Models.tile_to_world(middle.x, middle.y, 0.06)
			root.rotation.y = atan2(to.x - from.x, to.y - from.y)
			var length := maxf(0.5, from.distance_to(to)) * CELL
			root.add_child(_strip(radius * 2.0 * CELL, length, 0.25))
			var fill := _strip(radius * 2.0 * CELL, length, 0.5)
			root.add_child(fill)
			fills.append(fill)
		"Volley":
			root.position = Models.tile_to_world(from.x, from.y, 0.06)
			var base := atan2(to.x - from.x, to.y - from.y)
			var half := (VOLLEY_BOLTS - 1) / 2.0
			for index in range(VOLLEY_BOLTS):
				var arm := Node3D.new()
				arm.rotation.y = base - (index - half) * VOLLEY_SPREAD
				var strip := _strip(0.3 * CELL, VOLLEY_REACH * CELL, 0.45)
				strip.position.z = VOLLEY_REACH * CELL * 0.5
				arm.add_child(strip)
				root.add_child(arm)
		_:
			root.queue_free()
			return
	_telegraphs.append({"node": root, "fills": fills, "start": Time.get_ticks_msec(), "seconds": seconds})


func _update_telegraphs() -> void:
	var now := Time.get_ticks_msec()
	for telegraph: Dictionary in _telegraphs.duplicate():
		var share := clampf(float(now - int(telegraph["start"])) / (float(telegraph["seconds"]) * 1000.0), 0.0, 1.0)
		for fill: MeshInstance3D in telegraph["fills"]:
			fill.scale = Vector3(share, 1, share) if fill.mesh is CylinderMesh else Vector3(1, 1, share)
		if now > int(telegraph["start"]) + int(float(telegraph["seconds"]) * 1000.0) + 400:
			(telegraph["node"] as Node).queue_free()
			_telegraphs.erase(telegraph)


func _disc(radius: float, alpha: float) -> MeshInstance3D:
	var disc := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = 0.05
	mesh.radial_segments = 32
	disc.mesh = mesh
	disc.material_override = _warning(alpha)
	return disc


func _strip(width: float, length: float, alpha: float) -> MeshInstance3D:
	var strip := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = Vector3(width, 0.05, length)
	strip.mesh = mesh
	strip.material_override = _warning(alpha)
	return strip


func _warning(alpha: float) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	material.albedo_color = Color(1.0, 0.25, 0.15, alpha)
	material.no_depth_test = true
	return material


func _update_boss() -> void:
	var best: Dictionary = {}
	var nearest := BOSS_REACH
	for view: Dictionary in _monster_views.values():
		if not view.get("isBoss", false) or float(view.get("health", 0)) <= 0:
			continue
		var distance := Vector2(float(view["x"]), float(view["y"])).distance_to(_prediction.position)
		if distance <= nearest:
			nearest = distance
			best = view
	_hud.set_boss(best)


func _refresh_station() -> void:
	if not _hud.stations.visible:
		return
	if StationPanel.has_station(_hero_state):
		_hud.stations.show_state(_hero_state)
	else:
		_hud.stations.visible = false


func _build_target() -> Vector2i:
	var mouse := get_viewport().get_mouse_position()
	var origin := _camera.project_ray_origin(mouse)
	var direction := _camera.project_ray_normal(mouse)
	if absf(direction.y) < 0.0001:
		return Vector2i(roundi(_prediction.position.x), roundi(_prediction.position.y))
	var point := Models.world_to_tile(origin + direction * (-origin.y / direction.y))
	return Vector2i(roundi(point.x), roundi(point.y))


func _update_ghost() -> void:
	if _building.is_empty():
		_ghost.visible = false
		return
	var tile := _build_target()
	var kind := str(_building["kind"])
	var tall := 0.3 if kind == "Floor" else (CELL * 0.9 if kind in ["Wall", "Door"] else 1.4)
	(_ghost.mesh as BoxMesh).size = Vector3(CELL, tall, CELL * (0.3 if kind in ["Wall", "Door"] else 1.0))
	_ghost.position = Models.tile_to_world(tile.x, tile.y, tall * 0.5)
	_ghost.rotation.y = -int(_building["rotation"]) * PI * 0.5
	_ghost.visible = true


func _show_build_help() -> void:
	if _building.is_empty():
		_hud.set_build("")
		return
	var kind := str(_building["kind"])
	var cost := ""
	var here: Variant = _hero_state.get("overworld")
	if here is Dictionary and here.get("build") is Array:
		for option: Dictionary in here["build"]:
			if str(option.get("kind", "")) == kind:
				var parts: Array[String] = []
				for item: Dictionary in option.get("costs", []):
					parts.append("%s %d/%d" % [item.get("name", ""), int(item.get("have", 0)), int(item.get("need", 0))])
				cost = "  ·  " + ", ".join(parts) + ("" if option.get("canAfford", false) else "  (missing materials)")
	var keys: Array[String] = []
	for index in range(PIECES.size()):
		keys.append("%d %s" % [(index + 1) % 10, PIECES[index]] if index < 10 else PIECES[index])
	_hud.set_build("Building: %s%s\n%s\nQ/E cycle · click or Enter place · R rotate · Del remove · C or Esc stop" % [kind, cost, " · ".join(keys.slice(0, 10))])


func _place() -> void:
	var tile := _build_target()
	await _act("Build", [str(_building["kind"]), tile.x, tile.y, int(_building["rotation"])])


func _dismantle() -> void:
	var tile := _build_target()
	await _act("Dismantle", [tile.x, tile.y])


func _stop_building() -> void:
	_building = {}
	_ghost.visible = false
	_hud.set_build("")


func _make_weather() -> GPUParticles3D:
	var particles := GPUParticles3D.new()
	particles.amount = 1500
	particles.lifetime = 1.6
	particles.visibility_aabb = AABB(Vector3(-60, -40, -60), Vector3(120, 80, 120))
	var process := ParticleProcessMaterial.new()
	process.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	process.emission_box_extents = Vector3(45, 1, 45)
	process.direction = Vector3(0.1, -1, 0)
	process.spread = 4.0
	process.initial_velocity_min = 22.0
	process.initial_velocity_max = 28.0
	process.gravity = Vector3(0, -9.8, 0)
	particles.process_material = process
	var drop := QuadMesh.new()
	drop.size = Vector2(0.06, 0.9)
	var material := StandardMaterial3D.new()
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	material.albedo_color = Color(0.75, 0.85, 1.0, 0.5)
	material.billboard_mode = BaseMaterial3D.BILLBOARD_FIXED_Y
	drop.material = material
	particles.draw_pass_1 = drop
	particles.emitting = false
	return particles


func _apply_weather() -> void:
	var here: Variant = _hero_state.get("overworld")
	var weather := str(here.get("weather", "")) if here is Dictionary and here.get("weather") != null else ""
	var dungeon: bool = _welcome.get("overworld") is Dictionary and _welcome["overworld"].get("dungeon") is Dictionary
	var raining := not dungeon and weather in ["Rain", "Snow", "Sandstorm", "Ashfall"]
	_weather.emitting = raining
	if raining:
		var looks := {
			"Rain": [Vector3(0.1, -1, 0), 25.0, -9.8, 1.6, Vector2(0.06, 0.9), Color(0.75, 0.85, 1.0, 0.5)],
			"Snow": [Vector3(0.1, -1, 0), 5.0, -1.5, 6.0, Vector2(0.25, 0.25), Color(1, 1, 1, 0.9)],
			"Sandstorm": [Vector3(1, -0.15, 0.2), 18.0, -0.5, 3.0, Vector2(0.3, 0.12), Color(0.85, 0.7, 0.45, 0.6)],
			"Ashfall": [Vector3(0.2, -1, 0), 3.0, -0.8, 7.0, Vector2(0.2, 0.2), Color(0.35, 0.32, 0.3, 0.85)],
		}
		var look: Array = looks[weather]
		var process := _weather.process_material as ParticleProcessMaterial
		process.direction = look[0]
		process.initial_velocity_min = float(look[1]) * 0.85
		process.initial_velocity_max = float(look[1]) * 1.15
		process.gravity = Vector3(0, look[2], 0)
		_weather.lifetime = look[3]
		var drop := _weather.draw_pass_1 as QuadMesh
		drop.size = look[4]
		(drop.material as StandardMaterial3D).albedo_color = look[5]
	_weather.position = Models.tile_to_world(_prediction.position.x, _prediction.position.y, 30.0)


func _leave() -> void:
	if _leaving:
		return
	_leaving = true
	await Session.room.leave()
	_main.show_home()


func _on_closed(reason: String) -> void:
	if _leaving:
		return
	_leaving = true
	_main.show_home(reason)
