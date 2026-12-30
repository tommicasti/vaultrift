class_name BackpackPanel
extends PanelContainer

signal action(target: String, arguments: Array)

const GEAR := ["Sword", "Axe", "Bow", "Dagger", "Spear", "Shield", "Head", "Body", "Feet", "Ring", "Cloak", "ClassMod", "Necklace", "Lantern", "Staff", "Tool"]
const USABLE := ["Potion", "Scroll"]
const STATS := ["Health", "Attack", "Defense", "Evasion", "Critical", "Mana"]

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


func show_state(state: Dictionary) -> void:
	for child in _content.get_children():
		child.queue_free()
	var player: Dictionary = state.get("player", {})
	var header := UiKit.row(12)
	header.add_child(UiKit.label("Backpack", 22, UiKit.ACCENT))
	var spacer := Control.new()
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(spacer)
	header.add_child(UiKit.label("%d coins" % int(player.get("coins", 0)), 16, UiKit.EXPERIENCE))
	header.add_child(UiKit.button("Close", func() -> void: visible = false))
	_content.add_child(header)
	var points := int(player.get("unspentPoints", 0))
	if points > 0:
		_content.add_child(UiKit.label("%d stat points to spend" % points, 16, UiKit.ACCENT))
		var buttons := UiKit.row(6)
		for stat: String in STATS:
			buttons.add_child(UiKit.button("+ " + stat, func() -> void: action.emit("SpendPoint", [stat])))
		_content.add_child(buttons)
	_content.add_child(UiKit.label("Worn", 18, UiKit.ACCENT))
	for equipped: Dictionary in player.get("equipment", []):
		var line := UiKit.row(8)
		var slot := str(equipped.get("slot", ""))
		line.add_child(_item_label("%s: %s" % [slot, equipped.get("item", {}).get("name", "")], equipped.get("item", {})))
		line.add_child(UiKit.button("Take off", func() -> void: action.emit("Unequip", [slot])))
		_content.add_child(line)
	var merchant: Variant = state.get("merchant")
	var trading: bool = merchant is Dictionary and merchant.get("isNearby", false)
	var inventory: Array = state.get("inventory", [])
	_content.add_child(UiKit.label("Carried %d / %d" % [inventory.size(), int(state.get("inventoryCapacity", 0))], 18, UiKit.ACCENT))
	for entry: Dictionary in inventory:
		var item: Dictionary = entry.get("item", {})
		var id := int(entry.get("id", 0))
		var category := str(item.get("category", ""))
		var line := UiKit.row(8)
		var quantity := int(entry.get("quantity", 1))
		line.add_child(_item_label("%s%s" % [item.get("name", ""), " ×%d" % quantity if quantity > 1 else ""], item))
		if GEAR.has(category):
			line.add_child(UiKit.button("Equip", func() -> void: action.emit("Equip", [id, null])))
		if USABLE.has(category):
			line.add_child(UiKit.button("Use", func() -> void: action.emit("Use", [id])))
		if category in ["Potion", "Food", "Scroll"]:
			for slot in range(3):
				var key: String = ["Q", "R", "F"][slot]
				line.add_child(UiKit.button(key, func() -> void: action.emit("AssignQuickSlot", [id, slot])))
		if category == "Rune":
			for key in range(4):
				line.add_child(UiKit.button("Learn %d" % (key + 1), func() -> void: action.emit("Learn", [id, key])))
		if category == "Food":
			line.add_child(UiKit.button("Eat", func() -> void: action.emit("Eat", [id])))
		if trading:
			line.add_child(UiKit.button("Sell %d" % int(entry.get("sellPrice", 0)), func() -> void: action.emit("Sell", [id])))
		line.add_child(UiKit.button("Drop", func() -> void: action.emit("Discard", [id])))
		_content.add_child(line)
	if trading:
		_content.add_child(UiKit.label("Merchant", 18, UiKit.ACCENT))
		for offer: Dictionary in merchant.get("offers", []):
			var line := UiKit.row(8)
			var offer_id := int(offer.get("id", 0))
			line.add_child(_item_label(str(offer.get("item", {}).get("name", "")), offer.get("item", {})))
			line.add_child(UiKit.button("Buy %d" % int(offer.get("price", 0)), func() -> void: action.emit("Buy", [offer_id])))
			_content.add_child(line)


func _item_label(text: String, item: Dictionary) -> Label:
	var label := UiKit.label(text, 15, WorldScreen.RARITY.get(str(item.get("rarity", "Common")), UiKit.TEXT))
	label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	label.clip_text = true
	var description := str(item.get("description", "")) if item.get("description") != null else ""
	var modifiers: Array = item.get("modifiers", []) if item.get("modifiers") is Array else []
	var parts: Array[String] = []
	for modifier: Dictionary in modifiers:
		parts.append("%s %+d" % [modifier.get("stat", ""), int(modifier.get("amount", modifier.get("value", 0)))])
	label.tooltip_text = (description + "\n" if description != "" else "") + ", ".join(parts)
	label.mouse_filter = Control.MOUSE_FILTER_PASS
	return label
