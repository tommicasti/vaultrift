class_name UiKit
extends RefCounted

const BACKGROUND := Color("16131f")
const PANEL := Color("231e31")
const ACCENT := Color("c9a86a")
const TEXT := Color("ece6d8")
const MUTED := Color("9a92a8")
const DANGER := Color("ff7a6a")
const HEALTH := Color("4ad06a")
const MANA := Color("4aa8ff")
const EXPERIENCE := Color("e6c24a")

static var _theme: Theme


static func theme() -> Theme:
	if _theme:
		return _theme
	_theme = Theme.new()
	_theme.default_font_size = 16
	_theme.set_color("font_color", "Label", TEXT)
	_theme.set_color("font_color", "Button", TEXT)
	_theme.set_color("font_hover_color", "Button", ACCENT)
	_theme.set_color("font_color", "LineEdit", TEXT)
	_theme.set_stylebox("normal", "Button", _box(Color("3a3150"), 6))
	_theme.set_stylebox("hover", "Button", _box(Color("4a3f66"), 6))
	_theme.set_stylebox("pressed", "Button", _box(Color("2c2540"), 6))
	_theme.set_stylebox("disabled", "Button", _box(Color("2a2536"), 6))
	_theme.set_stylebox("focus", "Button", _box(Color(0, 0, 0, 0), 6, ACCENT))
	_theme.set_stylebox("normal", "LineEdit", _box(Color("120f19"), 6, Color("4a4060")))
	_theme.set_stylebox("focus", "LineEdit", _box(Color("120f19"), 6, ACCENT))
	_theme.set_stylebox("panel", "PanelContainer", _box(PANEL, 10))
	_theme.set_stylebox("normal", "OptionButton", _box(Color("3a3150"), 6))
	_theme.set_stylebox("hover", "OptionButton", _box(Color("4a3f66"), 6))
	return _theme


static func _box(color: Color, radius: int, border := Color(0, 0, 0, 0)) -> StyleBoxFlat:
	var box := StyleBoxFlat.new()
	box.bg_color = color
	box.set_corner_radius_all(radius)
	box.content_margin_left = 10
	box.content_margin_right = 10
	box.content_margin_top = 6
	box.content_margin_bottom = 6
	if border.a > 0:
		box.set_border_width_all(2)
		box.border_color = border
	return box


static func label(text: String, size := 16, color := TEXT) -> Label:
	var node := Label.new()
	node.text = text
	node.add_theme_font_size_override("font_size", size)
	node.add_theme_color_override("font_color", color)
	return node


static func button(text: String, action: Callable) -> Button:
	var node := Button.new()
	node.text = text
	node.pressed.connect(action)
	return node


static func field(placeholder: String, secret := false) -> LineEdit:
	var node := LineEdit.new()
	node.placeholder_text = placeholder
	node.secret = secret
	node.custom_minimum_size = Vector2(240, 0)
	return node


static func panel(child: Control) -> PanelContainer:
	var node := PanelContainer.new()
	node.add_child(child)
	return node


static func column(spacing := 8) -> VBoxContainer:
	var node := VBoxContainer.new()
	node.add_theme_constant_override("separation", spacing)
	return node


static func row(spacing := 8) -> HBoxContainer:
	var node := HBoxContainer.new()
	node.add_theme_constant_override("separation", spacing)
	return node


static func bar(color: Color, width := 220.0, height := 12.0) -> ProgressBar:
	var node := ProgressBar.new()
	node.show_percentage = false
	node.custom_minimum_size = Vector2(width, height)
	var fill := StyleBoxFlat.new()
	fill.bg_color = color
	fill.set_corner_radius_all(3)
	var back := StyleBoxFlat.new()
	back.bg_color = Color(0, 0, 0, 0.55)
	back.set_corner_radius_all(3)
	node.add_theme_stylebox_override("fill", fill)
	node.add_theme_stylebox_override("background", back)
	return node
