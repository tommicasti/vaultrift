class_name DialoguePanel
extends PanelContainer

signal command(name: String)

var _graph: Dictionary = {}
var _node_id := ""
var _quest: Dictionary = {}
var _words: Dictionary = {}
var _speaker: Label
var _line: Label
var _choices: VBoxContainer


func _init() -> void:
	set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	grow_horizontal = Control.GROW_DIRECTION_BOTH
	grow_vertical = Control.GROW_DIRECTION_BEGIN
	position.y = -110
	custom_minimum_size = Vector2(620, 0)
	var column := UiKit.column(10)
	add_child(column)
	_speaker = UiKit.label("", 18, UiKit.ACCENT)
	column.add_child(_speaker)
	_line = UiKit.label("", 17)
	_line.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_line.custom_minimum_size = Vector2(580, 0)
	column.add_child(_line)
	_choices = UiKit.column(6)
	column.add_child(_choices)
	visible = false


func open(id: String, quest: Dictionary, words: Dictionary) -> void:
	_graph = Dialogue.graph(id)
	_quest = quest
	_words = words.duplicate()
	if not quest.is_empty():
		for key in ["title", "objective", "count", "needed", "coins", "experience"]:
			_words[key] = quest.get(key, "")
	_speaker.text = Dialogue.say(str(_graph.get("speaker", "")))
	visible = true
	_go(str(_graph.get("start", "")))


func update_quest(quest: Dictionary) -> void:
	_quest = quest


func _go(id: String) -> void:
	var nodes: Dictionary = _graph.get("nodes", {})
	var node: Dictionary = nodes.get(id, {"end": true})
	if node.get("end", false):
		visible = false
		return
	_node_id = id
	_line.text = Dialogue.say(str(node.get("line", "")), _words)
	for child in _choices.get_children():
		child.queue_free()
	var state := str(_quest.get("state", "None")) if not _quest.is_empty() else "None"
	if node.has("next") and not node.has("choices"):
		_choices.add_child(UiKit.button("…", func() -> void: _go(str(node["next"]))))
		return
	var number := 1
	for choice: Dictionary in Dialogue.choices_at(node, state):
		var target := str(choice.get("to", "end"))
		var action := str(choice.get("do", ""))
		var button := UiKit.button("%d. %s" % [number, Dialogue.say(str(choice.get("text", "")), _words)], func() -> void:
			if action != "":
				command.emit(action)
			_go(target))
		button.alignment = HORIZONTAL_ALIGNMENT_LEFT
		_choices.add_child(button)
		number += 1
