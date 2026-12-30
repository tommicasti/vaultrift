class_name Dialogue
extends RefCounted

const FOLDER := "res://game/dialogue/"
const COMMANDS := ["trade", "accept", "turnIn", "summon"]
const RANK := {"Ready": 0, "Active": 1, "Available": 2}

static var _lines: Dictionary = {}
static var _graphs: Dictionary = {}


static func graph(id: String) -> Dictionary:
	if not _graphs.has(id):
		_graphs[id] = _read(FOLDER + id + ".json")
	return _graphs[id]


static func say(key: String, words: Dictionary = {}) -> String:
	if _lines.is_empty():
		_lines = _read(FOLDER + "lines.en.json")
	var text := str(_lines.get(key, key))
	for word: String in words.keys():
		text = text.replace("{%s}" % word, str(words[word]))
	return text


static func choices_at(node: Dictionary, quest_state: String) -> Array:
	var shown: Array = []
	for choice: Dictionary in node.get("choices", []):
		var condition: Variant = choice.get("if")
		if condition is Dictionary and condition.has("quest") and str(condition["quest"]) != quest_state:
			continue
		shown.append(choice)
	return shown


static func quest_for(quests: Variant, giver: String) -> Dictionary:
	var best: Dictionary = {}
	if not (quests is Array):
		return best
	for quest: Dictionary in quests:
		if str(quest.get("giver", "")) != giver or not quest.get("giverNear", false) or quest.get("state") == null:
			continue
		if best.is_empty() or RANK.get(str(quest["state"]), 9) < RANK.get(str(best["state"]), 9):
			best = quest
	return best


static func problems(graph_data: Dictionary) -> Array[String]:
	var found: Array[String] = []
	var nodes: Dictionary = graph_data.get("nodes", {})
	if not nodes.has(graph_data.get("start", "")):
		found.append("start is missing")
	for id: String in nodes.keys():
		var node: Dictionary = nodes[id]
		if node.get("end", false):
			continue
		if not node.has("line") or say(str(node["line"])) == str(node["line"]):
			found.append("%s: line has no text" % id)
		if node.has("next") and not nodes.has(node["next"]):
			found.append("%s: next is missing" % id)
		for choice: Dictionary in node.get("choices", []):
			if not nodes.has(choice.get("to", "")):
				found.append("%s: choice goes nowhere" % id)
			if choice.has("do") and not COMMANDS.has(choice["do"]):
				found.append("%s: unknown command" % id)
	return found


static func _read(path: String) -> Dictionary:
	var file := FileAccess.open(path, FileAccess.READ)
	if file == null:
		return {}
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	return parsed if parsed is Dictionary else {}
