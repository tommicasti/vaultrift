extends Node

const TIMEOUT_SECONDS := 20.0

const FALLBACK_MESSAGES := {
	401: "Wrong name or password.",
	409: "That name is already taken.",
	429: "Too many attempts. Wait a minute and try again.",
}


func call_api(method: HTTPClient.Method, path: String, body: Variant = null) -> Dictionary:
	var request := HTTPRequest.new()
	request.timeout = TIMEOUT_SECONDS
	request.accept_gzip = true
	add_child(request)
	var headers := PackedStringArray(["Content-Type: application/json", "Accept: application/json"])
	headers.append_array(Session.auth_headers())
	var payload := "" if body == null else JSON.stringify(body)
	var started := request.request(Session.server_url + path, headers, method, payload)
	if started != OK:
		request.queue_free()
		return {"ok": false, "status": 0, "data": null, "error": "Could not reach the vault at %s." % Session.server_url}
	var answer: Array = await request.request_completed
	request.queue_free()
	var outcome: int = answer[0]
	var status: int = answer[1]
	var response_headers: PackedStringArray = answer[2]
	var raw: PackedByteArray = answer[3]
	Session.remember_cookie(response_headers)
	if outcome != HTTPRequest.RESULT_SUCCESS:
		return {"ok": false, "status": 0, "data": null, "error": "Could not reach the vault at %s." % Session.server_url}
	var text := raw.get_string_from_utf8()
	var data: Variant = JSON.parse_string(text) if text != "" else null
	if status >= 200 and status < 300:
		return {"ok": true, "status": status, "data": data, "error": ""}
	var detail := ""
	if data is Dictionary and data.has("detail"):
		detail = str(data["detail"])
	if detail == "":
		detail = FALLBACK_MESSAGES.get(status, "Something went wrong (error %d). Try again." % status)
	return {"ok": false, "status": status, "data": data, "error": detail}


func get_account() -> Dictionary:
	var answer := await call_api(HTTPClient.METHOD_GET, "/api/account")
	if answer["ok"]:
		Session.account = answer["data"] if answer["data"] is Dictionary else {}
	return answer


func login(user_name: String, password: String) -> Dictionary:
	var answer := await call_api(HTTPClient.METHOD_POST, "/api/account/login", {"userName": user_name, "password": password, "codes": []})
	if answer["ok"]:
		Session.account = answer["data"]
	return answer


func register(user_name: String, password: String) -> Dictionary:
	var answer := await call_api(HTTPClient.METHOD_POST, "/api/account/register", {"userName": user_name, "password": password, "email": null, "codes": []})
	if answer["ok"]:
		Session.account = answer["data"]
	return answer


func logout() -> Dictionary:
	var answer := await call_api(HTTPClient.METHOD_POST, "/api/account/logout", {})
	Session.forget_account()
	return answer


func get_vault() -> Dictionary:
	var answer := await call_api(HTTPClient.METHOD_GET, "/api/vault")
	if answer["ok"]:
		Session.vault = answer["data"]
	return answer


func get_classes() -> Dictionary:
	var answer := await call_api(HTTPClient.METHOD_GET, "/api/classes")
	if answer["ok"] and answer["data"] is Array:
		Session.classes = answer["data"]
	return answer


func create_hero(class_id: String, hero_name: String) -> Dictionary:
	return await call_api(HTTPClient.METHOD_POST, "/api/vault/heroes", {"classId": class_id, "name": hero_name})


func delete_hero(hero_id: String) -> Dictionary:
	var answer := await call_api(HTTPClient.METHOD_DELETE, "/api/vault/heroes/" + hero_id)
	if answer["ok"]:
		Session.vault = answer["data"]
	return answer


func create_overworld(seed: String) -> Dictionary:
	return await call_api(HTTPClient.METHOD_POST, "/api/vault/overworlds", {"seed": null if seed.strip_edges() == "" else seed.strip_edges()})


func delete_overworld(world_id: String) -> Dictionary:
	var answer := await call_api(HTTPClient.METHOD_DELETE, "/api/vault/overworlds/" + world_id)
	if answer["ok"]:
		Session.vault = answer["data"]
	return answer
