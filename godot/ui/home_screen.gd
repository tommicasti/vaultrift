class_name HomeScreen
extends Control

var _main: Node
var _status: Label
var _heroes: VBoxContainer
var _worlds: VBoxContainer
var _hero_name: LineEdit
var _hero_class: OptionButton
var _seed: LineEdit
var _code: LineEdit
var _busy := false


func _init(main: Node, message := "") -> void:
	_main = main
	theme = UiKit.theme()
	set_anchors_preset(Control.PRESET_FULL_RECT)
	var margin := MarginContainer.new()
	margin.set_anchors_preset(Control.PRESET_FULL_RECT)
	for side in ["left", "right", "top", "bottom"]:
		margin.add_theme_constant_override("margin_" + side, 32)
	add_child(margin)
	var page := UiKit.column(16)
	margin.add_child(page)
	var header := UiKit.row(16)
	header.add_child(UiKit.label("VAULTRIFT", 32, UiKit.ACCENT))
	var who := UiKit.label(str(Session.account.get("userName", "")), 18, UiKit.MUTED)
	who.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	who.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	header.add_child(who)
	header.add_child(UiKit.button("Sign out", _logout))
	page.add_child(header)
	_status = UiKit.label(message, 15, UiKit.DANGER)
	_status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	page.add_child(_status)
	var columns := UiKit.row(24)
	columns.size_flags_vertical = Control.SIZE_EXPAND_FILL
	page.add_child(columns)
	var heroes := _hero_column()
	heroes.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	columns.add_child(heroes)
	var worlds := _world_column()
	worlds.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	columns.add_child(worlds)


func _ready() -> void:
	await _refresh()


func _hero_column() -> Control:
	var column := UiKit.column(10)
	column.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	column.add_child(UiKit.label("Heroes", 22, UiKit.ACCENT))
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_heroes = UiKit.column(6)
	_heroes.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(_heroes)
	column.add_child(scroll)
	column.add_child(UiKit.label("New hero", 16, UiKit.MUTED))
	var create := UiKit.row()
	_hero_name = UiKit.field("Name")
	_hero_class = OptionButton.new()
	create.add_child(_hero_name)
	create.add_child(_hero_class)
	create.add_child(UiKit.button("Create", _create_hero))
	column.add_child(create)
	return UiKit.panel(column)


func _world_column() -> Control:
	var column := UiKit.column(10)
	column.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	column.add_child(UiKit.label("Open worlds", 22, UiKit.ACCENT))
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_worlds = UiKit.column(6)
	_worlds.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(_worlds)
	column.add_child(scroll)
	column.add_child(UiKit.label("New world", 16, UiKit.MUTED))
	var create := UiKit.row()
	_seed = UiKit.field("Seed (optional)")
	create.add_child(_seed)
	create.add_child(UiKit.button("Create the world", _create_world))
	column.add_child(create)
	column.add_child(UiKit.label("Join a friend", 16, UiKit.MUTED))
	var join := UiKit.row()
	_code = UiKit.field("World code")
	join.add_child(_code)
	join.add_child(UiKit.button("Join", _join))
	column.add_child(join)
	return UiKit.panel(column)


func _refresh() -> void:
	var vault := await Api.get_vault()
	if not vault["ok"]:
		if vault["status"] == 401:
			_main.show_login("Sign in again.")
			return
		_status.text = vault["error"]
		return
	if Session.classes.is_empty():
		await Api.get_classes()
	_fill_classes()
	_fill_heroes()
	_fill_worlds()


func _fill_classes() -> void:
	_hero_class.clear()
	for entry: Dictionary in Session.classes:
		_hero_class.add_item(str(entry.get("name", entry.get("id", ""))))
		_hero_class.set_item_metadata(_hero_class.item_count - 1, str(entry.get("id", "")))


func _fill_heroes() -> void:
	for child in _heroes.get_children():
		child.queue_free()
	var heroes: Array = Session.vault.get("heroes", [])
	if heroes.is_empty():
		_heroes.add_child(UiKit.label("No heroes yet: create one below.", 15, UiKit.MUTED))
	if Session.hero_id == "" and not heroes.is_empty():
		Session.hero_id = str(heroes[0]["id"])
	for hero: Dictionary in heroes:
		var line := UiKit.row()
		var chosen := str(hero["id"]) == Session.hero_id
		var text := "%s  ·  %s  ·  Lv %d%s" % [hero.get("name", ""), str(hero.get("classId", "")).capitalize(), int(hero.get("level", 1)), "  ·  in a world" if hero.get("inWorld", false) else ""]
		var name := UiKit.label(("▶ " if chosen else "   ") + text, 16, UiKit.ACCENT if chosen else UiKit.TEXT)
		name.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		name.clip_text = true
		line.add_child(name)
		var id := str(hero["id"])
		line.add_child(UiKit.button("Choose", func() -> void:
			Session.hero_id = id
			_fill_heroes()))
		line.add_child(UiKit.button("Delete", func() -> void: await _delete_hero(id)))
		_heroes.add_child(line)


func _fill_worlds() -> void:
	for child in _worlds.get_children():
		child.queue_free()
	var worlds: Variant = Session.vault.get("overworlds")
	if not (worlds is Array) or worlds.is_empty():
		_worlds.add_child(UiKit.label("No open worlds yet: create one below.", 15, UiKit.MUTED))
		return
	for world: Dictionary in worlds:
		var line := UiKit.row()
		var seed := str(world.get("seed", ""))
		var text := "Seed %s  ·  %d zones seen%s" % [seed.left(8) + ("…" if seed.length() > 8 else ""), int(world.get("visited", 0)), "  ·  open" if world.get("isOpen", false) else ""]
		var name := UiKit.label(text)
		name.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		name.clip_text = true
		line.add_child(name)
		var id := str(world["id"])
		line.add_child(UiKit.button("Play", func() -> void: await _enter(id, false)))
		line.add_child(UiKit.button("Host co-op", func() -> void: await _enter(id, true)))
		line.add_child(UiKit.button("Delete", func() -> void: await _delete_world(id)))
		_worlds.add_child(line)


func _create_hero() -> void:
	if _busy or _hero_class.selected < 0:
		return
	if _hero_name.text.strip_edges() == "":
		_status.text = "Give your hero a name."
		return
	_busy = true
	var answer := await Api.create_hero(str(_hero_class.get_item_metadata(_hero_class.selected)), _hero_name.text.strip_edges())
	_busy = false
	if not answer["ok"]:
		_status.text = answer["error"]
		return
	Session.hero_id = str(answer["data"]["id"])
	_hero_name.text = ""
	_status.text = ""
	await _refresh()


func _delete_hero(id: String) -> void:
	if _busy:
		return
	_busy = true
	var answer := await Api.delete_hero(id)
	_busy = false
	if not answer["ok"]:
		_status.text = answer["error"]
		return
	if Session.hero_id == id:
		Session.hero_id = ""
	_fill_heroes()


func _create_world() -> void:
	if _busy:
		return
	_busy = true
	var answer := await Api.create_overworld(_seed.text)
	_busy = false
	if not answer["ok"]:
		_status.text = answer["error"]
		return
	_seed.text = ""
	_status.text = ""
	await _refresh()


func _delete_world(id: String) -> void:
	if _busy:
		return
	_busy = true
	var answer := await Api.delete_overworld(id)
	_busy = false
	if not answer["ok"]:
		_status.text = answer["error"]
		return
	_fill_worlds()


func _enter(world_id: String, shared: bool) -> void:
	if _busy:
		return
	if Session.hero_id == "":
		_status.text = "Choose a hero first."
		return
	_busy = true
	_status.text = "Entering the world..."
	var answer := await Session.room.create_overworld(Session.hero_id, world_id, shared)
	_busy = false
	if not answer["ok"]:
		_status.text = answer["error"]
		return
	Session.world_id = world_id
	_main.show_world(answer["result"])


func _join() -> void:
	if _busy:
		return
	if Session.hero_id == "":
		_status.text = "Choose a hero first."
		return
	if _code.text.strip_edges() == "":
		_status.text = "Write the world code your friend sees."
		return
	_busy = true
	_status.text = "Joining..."
	var answer := await Session.room.join(_code.text.strip_edges().to_upper(), Session.hero_id)
	_busy = false
	if not answer["ok"]:
		_status.text = answer["error"]
		return
	_main.show_world(answer["result"])


func _logout() -> void:
	await Api.logout()
	_main.show_login()
