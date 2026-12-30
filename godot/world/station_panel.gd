class_name StationPanel
extends PanelContainer

signal action(target: String, arguments: Array)

var _content: VBoxContainer


func _init() -> void:
	set_anchors_preset(Control.PRESET_CENTER)
	grow_horizontal = Control.GROW_DIRECTION_BOTH
	grow_vertical = Control.GROW_DIRECTION_BOTH
	custom_minimum_size = Vector2(760, 520)
	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(740, 500)
	add_child(scroll)
	_content = UiKit.column(6)
	_content.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(_content)
	visible = false


static func has_station(state: Dictionary) -> bool:
	var here: Variant = state.get("overworld")
	if not (here is Dictionary):
		return false
	for key in ["entrance", "altar", "stone", "shrine", "bench", "fire", "rack", "chest", "locker", "planter"]:
		if here.get(key) != null:
			return true
	for quest: Dictionary in here.get("quests", []) if here.get("quests") is Array else []:
		if quest.get("giverNear", false):
			return true
	return false


func show_state(state: Dictionary) -> void:
	for child in _content.get_children():
		child.queue_free()
	var header := UiKit.row(12)
	var title := UiKit.label("Nearby", 22, UiKit.ACCENT)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(title)
	header.add_child(UiKit.button("Close", func() -> void: visible = false))
	_content.add_child(header)
	var here: Dictionary = state.get("overworld", {}) if state.get("overworld") is Dictionary else {}
	var inventory: Array = state.get("inventory", [])
	if here.get("entrance") is Dictionary:
		_entrance(here["entrance"])
	if here.get("altar") is Dictionary:
		_altar(here["altar"])
	if here.get("stone") is Array:
		_stone(here["stone"])
	if here.get("shrine") is Dictionary:
		_section("Shrine")
		var ready := int(here["shrine"].get("readyIn", 0))
		_line(UiKit.label("The shrine answers prayers." if ready <= 0 else "The shrine rests for %d s." % ready), "Pray", "Pray", [], ready <= 0)
	if here.get("bench") is Dictionary:
		_recipes("Workbench", here["bench"].get("recipes", []))
		_upgrades(here["bench"].get("upgrades", []))
	if here.get("fire") is Array:
		_recipes("Fire", here["fire"])
		if here.get("fireOut") != null:
			_content.add_child(UiKit.label(str(here["fireOut"]), 14, UiKit.MUTED))
	if here.get("rack") is Array:
		_recipes("Drying rack", here["rack"])
	if here.get("chest") is Dictionary:
		_storage("Chest", here["chest"], "TakeChest", "StoreChest", inventory)
	if here.get("locker") is Dictionary:
		_storage("Locker", here["locker"], "TakeLocker", "StoreLocker", inventory)
	if here.get("planter") is Dictionary:
		_section("Planter")
		var planter: Dictionary = here["planter"]
		_line(UiKit.label("%s · %d berries%s" % [planter.get("state", ""), int(planter.get("berries", 0)), " · ripe in %d s" % int(planter.get("ripeIn", 0)) if int(planter.get("ripeIn", 0)) > 0 else ""]), "Tend", "Tend", [])
	if here.get("quests") is Array:
		_quests(here["quests"])


func show_deposit(state: Dictionary) -> void:
	for child in _content.get_children():
		child.queue_free()
	var header := UiKit.row(12)
	var title := UiKit.label("Deposit", 22, UiKit.ACCENT)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(title)
	header.add_child(UiKit.button("Close", func() -> void: visible = false))
	_content.add_child(header)
	var here: Dictionary = state.get("overworld", {}) if state.get("overworld") is Dictionary else {}
	var slots: Array = here.get("deposit", []) if here.get("deposit") is Array else []
	_storage("Stored", {"items": slots, "capacity": int(here.get("depositCapacity", 0))}, "Unstash", "Stash", state.get("inventory", []))


func _section(title: String) -> void:
	_content.add_child(UiKit.label(title, 18, UiKit.ACCENT))


func _line(label: Control, button: String, target: String, arguments: Array, enabled := true) -> void:
	var line := UiKit.row(8)
	label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	line.add_child(label)
	if button != "":
		var node := UiKit.button(button, func() -> void: action.emit(target, arguments))
		node.disabled = not enabled
		line.add_child(node)
	_content.add_child(line)


func _entrance(entrance: Dictionary) -> void:
	_section(str(entrance.get("name", "Dungeon")))
	var open: bool = entrance.get("open", false)
	var text := "The way down is open." if open else "Sealed: %s" % str(entrance.get("requires", ""))
	_line(UiKit.label(text), "Enter", "EnterDungeon", [], open)


func _altar(altar: Dictionary) -> void:
	_section("Altar of the %s" % str(altar.get("biome", "")).capitalize())
	_content.add_child(UiKit.label("Guardian: %s%s" % [altar.get("bossName", ""), " (awake)" if altar.get("bossAwake", false) else ""]))
	_content.add_child(UiKit.label("Offering: %s · laid %d · you carry %d" % [altar.get("offeringName", ""), int(altar.get("offerings", 0)), int(altar.get("have", 0))], 15, UiKit.MUTED))
	if altar.get("hasRelic", false):
		_content.add_child(UiKit.label("Relic claimed: %s" % altar.get("relicName", ""), 15, UiKit.EXPERIENCE))
	_line(UiKit.label("Lay your offerings and call the guardian."), "Summon", "Summon", [], not altar.get("bossAwake", false))
	_line(UiKit.label("The stone hums. Something old is listening.", 15, UiKit.MUTED), "Listen", "talk_altar", [])


func _stone(powers: Array) -> void:
	_section("Power stone")
	for power: Dictionary in powers:
		var text := "%s — %s" % [power.get("name", ""), power.get("description", "")]
		if not power.get("unlocked", false):
			text += "  (needs %s)" % power.get("trophyName", "")
		var label := UiKit.label(text, 15, UiKit.ACCENT if power.get("chosen", false) else UiKit.TEXT)
		label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		_line(label, "Chosen" if power.get("chosen", false) else "Choose", "ChoosePower", [str(power.get("power", ""))], power.get("unlocked", false) and not power.get("chosen", false))


func _recipes(title: String, recipes: Array) -> void:
	_section(title)
	if recipes.is_empty():
		_content.add_child(UiKit.label("Nothing to make here yet.", 14, UiKit.MUTED))
	for recipe: Dictionary in recipes:
		var item: Dictionary = recipe.get("item", {})
		var quantity := int(recipe.get("quantity", 1))
		var costs: Array[String] = []
		for cost: Dictionary in recipe.get("costs", []):
			costs.append("%s %d/%d" % [cost.get("name", ""), int(cost.get("have", 0)), int(cost.get("need", 0))])
		var text := "%s%s  ·  %s" % [item.get("name", ""), " ×%d" % quantity if quantity > 1 else "", ", ".join(costs)]
		if not recipe.get("unlocked", true) and recipe.get("requires") != null:
			text += "  (needs %s)" % recipe["requires"]
		var label := UiKit.label(text, 15, WorldScreen.RARITY.get(str(item.get("rarity", "Common")), UiKit.TEXT))
		label.clip_text = true
		_line(label, "Make", "Craft", [str(recipe.get("id", ""))], recipe.get("canCraft", false))


func _upgrades(upgrades: Array) -> void:
	if upgrades.is_empty():
		return
	_section("Upgrades")
	for upgrade: Dictionary in upgrades:
		var costs: Array[String] = []
		for cost: Dictionary in upgrade.get("costs", []):
			costs.append("%s %d/%d" % [cost.get("name", ""), int(cost.get("have", 0)), int(cost.get("need", 0))])
		var label := UiKit.label("%s  ·  %s" % [upgrade.get("item", {}).get("name", ""), ", ".join(costs)], 15)
		label.clip_text = true
		_line(label, "Upgrade", "Upgrade", [int(upgrade.get("entryId", 0))], upgrade.get("canUpgrade", false))


func _storage(title: String, storage: Dictionary, take: String, store: String, inventory: Array) -> void:
	var items: Array = storage.get("items", [])
	_section("%s  %d / %d" % [title, items.size(), int(storage.get("capacity", 0))])
	for slot: Dictionary in items:
		var quantity := int(slot.get("quantity", 1))
		_line(UiKit.label("%s%s" % [slot.get("item", {}).get("name", ""), " ×%d" % quantity if quantity > 1 else ""]), "Take", take, [int(slot.get("index", 0))])
	if not inventory.is_empty():
		_content.add_child(UiKit.label("From your backpack", 14, UiKit.MUTED))
	for entry: Dictionary in inventory:
		var quantity := int(entry.get("quantity", 1))
		_line(UiKit.label("%s%s" % [entry.get("item", {}).get("name", ""), " ×%d" % quantity if quantity > 1 else ""], 15, UiKit.MUTED), "Store", store, [int(entry.get("id", 0))])


func _quests(quests: Array) -> void:
	var shown := false
	for quest: Dictionary in quests:
		var state := str(quest.get("state", "")) if quest.get("state") != null else ""
		if not quest.get("giverNear", false) and state == "":
			continue
		if not shown:
			_section("Quests")
			shown = true
		var label := UiKit.label("%s — %s (%d/%d) · %d coins, %d XP" % [quest.get("title", ""), quest.get("objective", ""), int(quest.get("count", 0)), int(quest.get("needed", 0)), int(quest.get("coins", 0)), int(quest.get("experience", 0))], 15)
		label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		var id := str(quest.get("id", ""))
		if state == "" and quest.get("giverNear", false):
			_line(label, "Accept", "AcceptQuest", [id])
		elif state == "Ready" and quest.get("giverNear", false):
			_line(label, "Turn in", "TurnInQuest", [id])
		else:
			_line(label, "", "", [])
