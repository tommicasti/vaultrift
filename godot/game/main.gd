extends Node

var _screen: Node


func _ready() -> void:
	RenderingServer.set_default_clear_color(UiKit.BACKGROUND)
	Session.room = Room.new()
	Session.room.name = "Room"
	add_child(Session.room)
	show_login()
	var answer := await Api.get_account()
	if answer["ok"] and not Session.account.is_empty():
		show_home()


func show_login(message := "") -> void:
	_swap(LoginScreen.new(self, message))


func show_home(message := "") -> void:
	_swap(HomeScreen.new(self, message))


func show_world(welcome: Dictionary) -> void:
	Session.welcome = welcome
	_swap(WorldScreen.new(self))


func _swap(screen: Node) -> void:
	if _screen:
		_screen.queue_free()
	_screen = screen
	add_child(screen)
