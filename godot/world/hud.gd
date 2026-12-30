class_name Hud
extends CanvasLayer

signal leave_requested

const LOG_LINES := 7

var overlay: Control
var _name: Label
var _health: ProgressBar
var _health_text: Label
var _mana: ProgressBar
var _experience: ProgressBar
var _details: Label
var _zone: Label
var _party: VBoxContainer
var _log: VBoxContainer
var _menu: PanelContainer
var backpack := BackpackPanel.new()
var stations := StationPanel.new()
var minimap := Minimap.new()
var dialogue := DialoguePanel.new()
var world_map := WorldMap.new()
var _boss: PanelContainer
var _boss_name: Label
var _boss_bar: ProgressBar
var _actions: HBoxContainer
var _build: Label
var _code: Label
var _lines: Array[String] = []


func _init() -> void:
	layer = 5
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.theme = UiKit.theme()
	add_child(root)
	overlay = Control.new()
	overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(overlay)
	root.add_child(_status_panel())
	root.add_child(_party_panel())
	root.add_child(_log_panel())
	root.add_child(_hint())
	root.add_child(_action_bar())
	_build = UiKit.label("", 15, UiKit.ACCENT)
	_build.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_build.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_build.position.y = 12
	_build.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_build.add_theme_color_override("font_outline_color", Color.BLACK)
	_build.add_theme_constant_override("outline_size", 5)
	root.add_child(_build)
	root.add_child(_boss_panel())
	root.add_child(backpack)
	root.add_child(stations)
	root.add_child(dialogue)
	root.add_child(world_map)
	_menu = _menu_panel()
	root.add_child(_menu)


func set_hero(state: Dictionary, zone_text: String) -> void:
	var player: Dictionary = state.get("player", {})
	_name.text = "%s  ·  Lv %d" % [player.get("name", ""), int(player.get("level", 1))]
	_health.max_value = maxf(1, float(player.get("maxHealth", 1)))
	_health.value = float(player.get("health", 0))
	_health_text.text = "%d / %d" % [int(player.get("health", 0)), int(player.get("maxHealth", 0))]
	_mana.max_value = maxf(1, float(player.get("maxMana", 1)))
	_mana.value = float(player.get("mana", 0))
	_experience.max_value = maxf(1, float(player.get("experienceToNextLevel", 1)))
	_experience.value = float(player.get("experience", 0))
	var extra: Array[String] = []
	if int(player.get("unspentPoints", 0)) > 0:
		extra.append("%d points to spend" % int(player.get("unspentPoints", 0)))
	var here: Variant = state.get("overworld")
	if here is Dictionary:
		if int(here.get("hunger", 0)) > 0:
			extra.append("hungry")
		if here.get("chilled", false):
			extra.append("chilled")
		if here.get("weather") != null and str(here["weather"]) != "" and str(here["weather"]) != "Clear":
			extra.append(str(here["weather"]).to_lower())
		if here.get("isNight", false):
			extra.append("night")
	_details.text = "ATK %d · DEF %d · %d coins%s" % [int(player.get("attack", 0)), int(player.get("defense", 0)), int(player.get("coins", 0)), ("  ·  " + " · ".join(extra)) if not extra.is_empty() else ""]
	if zone_text != "":
		_zone.text = zone_text


func set_zone(text: String) -> void:
	_zone.text = text


func set_code(code: String, shared: bool) -> void:
	_code.text = "World code %s" % code if shared else "Solo world"


func set_party(members: Array, heroes: Dictionary, me: int) -> void:
	for child in _party.get_children():
		child.queue_free()
	for member: Dictionary in members:
		var id := int(member.get("heroId", 0))
		var seen: Dictionary = heroes.get(id, {})
		var text := str(member.get("name", ""))
		if member.get("isHost", false):
			text += " ★"
		if seen.has("level"):
			text += "  Lv %d" % int(seen["level"])
		var label := UiKit.label(text, 14, UiKit.ACCENT if id == me else UiKit.TEXT)
		_party.add_child(label)
		if id != me and not seen.is_empty():
			var bar := UiKit.bar(UiKit.HEALTH, 120, 5)
			bar.max_value = maxf(1, float(seen.get("maxHealth", 1)))
			bar.value = 0 if seen.get("dead", false) else float(seen.get("health", 0))
			_party.add_child(bar)


func note(text: String) -> void:
	_lines.append(text)
	while _lines.size() > LOG_LINES:
		_lines.pop_front()
	for child in _log.get_children():
		child.queue_free()
	for line in _lines:
		var label := UiKit.label(line, 14)
		label.add_theme_color_override("font_outline_color", Color.BLACK)
		label.add_theme_constant_override("outline_size", 4)
		_log.add_child(label)


func toggle_menu() -> void:
	_menu.visible = not _menu.visible


func menu_open() -> bool:
	return _menu.visible or backpack.visible or stations.visible or dialogue.visible or world_map.visible


func set_boss(view: Dictionary) -> void:
	_boss.visible = not view.is_empty()
	if view.is_empty():
		return
	_boss_name.text = str(view.get("name", "")) + ("  ·  ENRAGED" if view.get("enraged", false) else "")
	_boss_name.add_theme_color_override("font_color", UiKit.DANGER if view.get("enraged", false) else UiKit.ACCENT)
	_boss_bar.max_value = maxf(1.0, float(view.get("maxHealth", 1)))
	_boss_bar.value = float(view.get("health", 0))


func _boss_panel() -> Control:
	var column := UiKit.column(4)
	_boss_name = UiKit.label("", 18, UiKit.ACCENT)
	_boss_name.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	column.add_child(_boss_name)
	_boss_bar = UiKit.bar(UiKit.DANGER, 460, 14)
	column.add_child(_boss_bar)
	_boss = UiKit.panel(column)
	_boss.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_boss.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_boss.offset_top = 96
	_boss.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_boss.visible = false
	return _boss


func set_build(text: String) -> void:
	_build.text = text


func set_actions(state: Dictionary) -> void:
	for child in _actions.get_children():
		child.queue_free()
	var player: Dictionary = state.get("player", {})
	var spells: Array = player.get("spells", []) if player.get("spells") is Array else []
	var active := int(player.get("activeSpell", -1))
	for index in range(spells.size()):
		var spell: Variant = spells[index]
		if spell is Dictionary:
			_slot("%d" % (index + 1), "%s\n%d mana" % [spell.get("name", ""), int(spell.get("manaCost", 0))], index == active, int(player.get("mana", 0)) >= int(spell.get("manaCost", 0)))
	var ability: Variant = player.get("ability")
	if ability is Dictionary:
		var cooldown := int(ability.get("cooldown", 0))
		_slot("E", "%s\n%s" % [str(ability.get("kind", "")).capitalize(), "ready" if cooldown <= 0 else "%d s" % cooldown], int(ability.get("activeTurns", 0)) > 0, cooldown <= 0)
	var keys := ["Q", "R", "F"]
	var slots: Array = player.get("quickSlots", []) if player.get("quickSlots") is Array else []
	for index in range(mini(slots.size(), keys.size())):
		var slot: Dictionary = slots[index]
		var item: Variant = slot.get("item")
		_slot(keys[index], ("%s ×%d" % [item.get("name", ""), int(slot.get("quantity", 0))]) if item is Dictionary else "empty", false, item is Dictionary)
	var here: Variant = state.get("overworld")
	if here is Dictionary and here.get("power") is Dictionary:
		var power: Dictionary = here["power"]
		var ready := int(power.get("readySeconds", 0))
		_slot("Z", "%s\n%s" % [power.get("name", ""), "ready" if ready <= 0 else "%d s" % ready], int(power.get("activeSeconds", 0)) > 0, ready <= 0)


func _slot(key: String, text: String, lit: bool, usable: bool) -> void:
	var box := UiKit.column(0)
	box.add_child(UiKit.label(key, 12, UiKit.ACCENT))
	var label := UiKit.label(text, 12, UiKit.TEXT if usable else UiKit.MUTED)
	label.custom_minimum_size = Vector2(92, 0)
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	box.add_child(label)
	var panel := UiKit.panel(box)
	if lit:
		var style := StyleBoxFlat.new()
		style.bg_color = Color("3a3150")
		style.set_border_width_all(2)
		style.border_color = UiKit.ACCENT
		style.set_corner_radius_all(8)
		style.content_margin_left = 8
		style.content_margin_right = 8
		style.content_margin_top = 4
		style.content_margin_bottom = 4
		panel.add_theme_stylebox_override("panel", style)
	_actions.add_child(panel)


func _action_bar() -> Control:
	_actions = UiKit.row(6)
	_actions.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	_actions.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_actions.grow_vertical = Control.GROW_DIRECTION_BEGIN
	_actions.position.y = -30
	_actions.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return _actions


func _status_panel() -> Control:
	var column := UiKit.column(4)
	_name = UiKit.label("", 18, UiKit.ACCENT)
	column.add_child(_name)
	var health_row := UiKit.row(8)
	_health = UiKit.bar(UiKit.HEALTH)
	health_row.add_child(_health)
	_health_text = UiKit.label("", 13, UiKit.MUTED)
	health_row.add_child(_health_text)
	column.add_child(health_row)
	_mana = UiKit.bar(UiKit.MANA, 220, 6)
	column.add_child(_mana)
	_experience = UiKit.bar(UiKit.EXPERIENCE, 220, 4)
	column.add_child(_experience)
	_details = UiKit.label("", 13, UiKit.MUTED)
	column.add_child(_details)
	_zone = UiKit.label("", 13, UiKit.MUTED)
	column.add_child(_zone)
	var panel := UiKit.panel(column)
	panel.position = Vector2(12, 12)
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return panel


func _party_panel() -> Control:
	var column := UiKit.column(3)
	_code = UiKit.label("", 14, UiKit.ACCENT)
	column.add_child(_code)
	column.add_child(minimap)
	_party = UiKit.column(2)
	column.add_child(_party)
	var panel := UiKit.panel(column)
	panel.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	panel.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	panel.offset_left = -12
	panel.offset_right = -12
	panel.offset_top = 12
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return panel


func _log_panel() -> Control:
	_log = UiKit.column(2)
	_log.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	_log.grow_vertical = Control.GROW_DIRECTION_BEGIN
	_log.position = Vector2(14, -40)
	_log.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return _log


func _hint() -> Control:
	var hint := UiKit.label("WASD move · Shift run · Space/click attack · 1-4 spell · E ability · Q R F quick slots · X use · B rest · G deposit · C build · Z power · M map · Tab backpack · right-drag turn · Esc menu", 13, UiKit.MUTED)
	hint.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	hint.grow_horizontal = Control.GROW_DIRECTION_BOTH
	hint.grow_vertical = Control.GROW_DIRECTION_BEGIN
	hint.position.y = -8
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	return hint


func _menu_panel() -> PanelContainer:
	var column := UiKit.column(10)
	column.add_child(UiKit.label("Paused menu", 20, UiKit.ACCENT))
	column.add_child(UiKit.label("The world keeps running while this is open.", 13, UiKit.MUTED))
	column.add_child(UiKit.button("Back to the game", toggle_menu))
	column.add_child(UiKit.button("Leave the world", func() -> void: leave_requested.emit()))
	var panel := UiKit.panel(column)
	panel.set_anchors_preset(Control.PRESET_CENTER)
	panel.grow_horizontal = Control.GROW_DIRECTION_BOTH
	panel.grow_vertical = Control.GROW_DIRECTION_BOTH
	panel.visible = false
	return panel
