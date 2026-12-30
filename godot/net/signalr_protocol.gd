class_name SignalRProtocol
extends RefCounted

const SEPARATOR := "\u001e"
const INVOCATION := 1
const STREAM_ITEM := 2
const COMPLETION := 3
const PING := 6
const CLOSE := 7


static func handshake() -> String:
	return JSON.stringify({"protocol": "json", "version": 1}) + SEPARATOR


static func invocation(id: String, target: String, arguments: Array) -> String:
	var message := {"type": INVOCATION, "target": target, "arguments": arguments}
	if id != "":
		message["invocationId"] = id
	return JSON.stringify(message) + SEPARATOR


static func ping() -> String:
	return JSON.stringify({"type": PING}) + SEPARATOR


static func close() -> String:
	return JSON.stringify({"type": CLOSE}) + SEPARATOR


static func split(buffer: String) -> Dictionary:
	var records: Array[String] = []
	var rest := buffer
	var cut := rest.find(SEPARATOR)
	while cut >= 0:
		records.append(rest.substr(0, cut))
		rest = rest.substr(cut + 1)
		cut = rest.find(SEPARATOR)
	return {"records": records, "rest": rest}


static func parse(record: String) -> Dictionary:
	var parsed: Variant = JSON.parse_string(record)
	return parsed if parsed is Dictionary else {}


static func hub_message(error: String) -> String:
	var marker := "HubException: "
	var at := error.find(marker)
	return error.substr(at + marker.length()) if at >= 0 else error
