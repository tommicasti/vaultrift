class_name SignalRClient
extends Node

signal connected
signal disconnected(reason: String)
signal message(target: String, arguments: Array)

const PING_SECONDS := 5.0
const TIMEOUT_SECONDS := 15.0
const INBOUND_BUFFER := 16 * 1024 * 1024

var _socket := WebSocketPeer.new()
var _buffer := ""
var _handshaken := false
var _greeted := false
var _open := false
var _next_id := 1
var _pending := {}
var _since_sent := 0.0
var _since_heard := 0.0


func open(url: String, headers: PackedStringArray) -> Error:
	close_now()
	_socket = WebSocketPeer.new()
	_socket.inbound_buffer_size = INBOUND_BUFFER
	_socket.max_queued_packets = 4096
	_socket.handshake_headers = headers
	_buffer = ""
	_handshaken = false
	_greeted = false
	_open = true
	_since_sent = 0.0
	_since_heard = 0.0
	return _socket.connect_to_url(url)


func is_ready() -> bool:
	return _open and _handshaken


func invoke(target: String, arguments: Array = []) -> Dictionary:
	if not is_ready():
		return {"ok": false, "error": "Not connected to the vault."}
	var id := str(_next_id)
	_next_id += 1
	var waiter := Waiter.new()
	_pending[id] = waiter
	_send(SignalRProtocol.invocation(id, target, arguments))
	await waiter.done
	return waiter.answer


func send(target: String, arguments: Array = []) -> void:
	if is_ready():
		_send(SignalRProtocol.invocation("", target, arguments))


func close_now() -> void:
	if _open and _socket.get_ready_state() == WebSocketPeer.STATE_OPEN:
		_socket.send_text(SignalRProtocol.close())
		_socket.close()
	_finish("")


func _process(delta: float) -> void:
	if not _open:
		return
	_socket.poll()
	var state := _socket.get_ready_state()
	if state == WebSocketPeer.STATE_OPEN:
		if not _greeted:
			_greeted = true
			_send(SignalRProtocol.handshake())
		while _socket.get_available_packet_count() > 0:
			_since_heard = 0.0
			_receive(_socket.get_packet().get_string_from_utf8())
		_since_sent += delta
		_since_heard += delta
		if _handshaken and _since_sent >= PING_SECONDS:
			_send(SignalRProtocol.ping())
		if _since_heard >= TIMEOUT_SECONDS:
			_finish("The connection to the vault was lost.")
	elif state == WebSocketPeer.STATE_CLOSED:
		var reason := _socket.get_close_reason()
		_finish(reason if reason != "" else "The connection to the vault was lost.")


func _send(text: String) -> void:
	_since_sent = 0.0
	_socket.send_text(text)


func _receive(text: String) -> void:
	var split := SignalRProtocol.split(_buffer + text)
	_buffer = split["rest"]
	for record: String in split["records"]:
		var parsed := SignalRProtocol.parse(record)
		if not _handshaken:
			if parsed.has("error"):
				_finish(str(parsed["error"]))
				return
			_handshaken = true
			connected.emit()
			continue
		_handle(parsed)


func _handle(parsed: Dictionary) -> void:
	match int(parsed.get("type", 0)):
		SignalRProtocol.INVOCATION:
			message.emit(str(parsed.get("target", "")), parsed.get("arguments", []))
		SignalRProtocol.COMPLETION:
			var id := str(parsed.get("invocationId", ""))
			if not _pending.has(id):
				return
			var waiter: Waiter = _pending[id]
			_pending.erase(id)
			if parsed.has("error"):
				waiter.finish({"ok": false, "error": SignalRProtocol.hub_message(str(parsed["error"]))})
			else:
				waiter.finish({"ok": true, "result": parsed.get("result")})
		SignalRProtocol.CLOSE:
			_finish(str(parsed.get("error", "The room closed.")))


func _finish(reason: String) -> void:
	if not _open:
		return
	_open = false
	_handshaken = false
	_greeted = false
	for id: String in _pending.keys():
		var waiter: Waiter = _pending[id]
		waiter.finish({"ok": false, "error": reason if reason != "" else "The connection closed."})
	_pending.clear()
	if _socket.get_ready_state() != WebSocketPeer.STATE_CLOSED:
		_socket.close()
	disconnected.emit(reason)


class Waiter:
	extends RefCounted
	signal done
	var answer := {}

	func finish(result: Dictionary) -> void:
		answer = result
		done.emit()
