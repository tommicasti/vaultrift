extends Node

const SETTINGS_PATH := "user://settings.cfg"
const DEFAULT_SERVER := "http://localhost:5219"
const COOKIE_NAME := "vaultrift.account"

var server_url := DEFAULT_SERVER
var cookie := ""
var account: Dictionary = {}
var vault: Dictionary = {}
var classes: Array = []
var hero_id := ""
var world_id := ""
var welcome: Dictionary = {}
var room: Room


func _ready() -> void:
	if OS.has_feature("web"):
		server_url = _page_origin()
	_load()


func is_web() -> bool:
	return OS.has_feature("web")


func set_server(url: String) -> void:
	var cleaned := url.strip_edges().trim_suffix("/")
	if cleaned == "":
		cleaned = DEFAULT_SERVER
	if cleaned != server_url:
		cookie = ""
	server_url = cleaned
	_save()


func remember_cookie(headers: PackedStringArray) -> void:
	for header in headers:
		if not header.to_lower().begins_with("set-cookie:"):
			continue
		var value := header.substr(header.find(":") + 1).strip_edges()
		var pair := value.split(";")[0].strip_edges()
		if not pair.begins_with(COOKIE_NAME + "="):
			continue
		var token := pair.substr(COOKIE_NAME.length() + 1)
		cookie = "" if token == "" else pair
		_save()


func auth_headers() -> PackedStringArray:
	if is_web() or cookie == "":
		return PackedStringArray()
	return PackedStringArray(["Cookie: " + cookie])


func forget_account() -> void:
	cookie = ""
	account = {}
	vault = {}
	_save()


func hub_url() -> String:
	var url := server_url
	if url.begins_with("https://"):
		url = "wss://" + url.substr(8)
	elif url.begins_with("http://"):
		url = "ws://" + url.substr(7)
	return url + "/hubs/room"


func _load() -> void:
	var config := ConfigFile.new()
	if config.load(SETTINGS_PATH) != OK:
		return
	if not is_web():
		server_url = str(config.get_value("server", "url", server_url))
		cookie = str(config.get_value("server", "cookie", ""))


func _save() -> void:
	if is_web():
		return
	var config := ConfigFile.new()
	config.set_value("server", "url", server_url)
	config.set_value("server", "cookie", cookie)
	config.save(SETTINGS_PATH)


func _page_origin() -> String:
	var origin: Variant = JavaScriptBridge.eval("window.location.origin", true)
	return str(origin) if origin != null else DEFAULT_SERVER
