class_name LoginScreen
extends Control

var _main: Node
var _name: LineEdit
var _password: LineEdit
var _server: LineEdit
var _status: Label
var _busy := false


func _init(main: Node, message := "") -> void:
	_main = main
	theme = UiKit.theme()
	set_anchors_preset(Control.PRESET_FULL_RECT)
	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(center)
	var column := UiKit.column(12)
	column.custom_minimum_size = Vector2(360, 0)
	center.add_child(UiKit.panel(column))
	var title := UiKit.label("VAULTRIFT", 40, UiKit.ACCENT)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	column.add_child(title)
	column.add_child(UiKit.label("Sign in to your vault", 16, UiKit.MUTED))
	_name = UiKit.field("Name")
	_password = UiKit.field("Password", true)
	_password.text_submitted.connect(func(_text: String) -> void: _login())
	column.add_child(_name)
	column.add_child(_password)
	var buttons := UiKit.row()
	var login := UiKit.button("Sign in", _login)
	login.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var register := UiKit.button("Create account", _register)
	register.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	buttons.add_child(login)
	buttons.add_child(register)
	column.add_child(buttons)
	if not Session.is_web():
		column.add_child(UiKit.label("Server", 14, UiKit.MUTED))
		_server = UiKit.field(Session.DEFAULT_SERVER)
		_server.text = Session.server_url
		column.add_child(_server)
	_status = UiKit.label(message, 14, UiKit.DANGER)
	_status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	column.add_child(_status)


func _login() -> void:
	await _submit(false)


func _register() -> void:
	await _submit(true)


func _submit(create: bool) -> void:
	if _busy:
		return
	if _name.text.strip_edges() == "" or _password.text == "":
		_status.text = "Write your name and password."
		return
	_busy = true
	_status.text = "Opening the vault..."
	if _server:
		Session.set_server(_server.text)
	var answer: Dictionary
	if create:
		answer = await Api.register(_name.text.strip_edges(), _password.text)
	else:
		answer = await Api.login(_name.text.strip_edges(), _password.text)
	_busy = false
	if answer["ok"]:
		_main.show_home()
	else:
		_status.text = answer["error"]
