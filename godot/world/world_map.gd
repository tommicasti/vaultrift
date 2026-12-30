class_name WorldMap
extends PanelContainer

const BIOMES := {
	"forest": Color("4f8a44"), "swamp": Color("4a6a3a"), "snow": Color("dfe8ef"), "castle": Color("8a8f7a"),
	"desert": Color("d8b878"), "volcano": Color("6a3a30"),
}

var _grid: Control
var _zones: Array = []
var _here := Vector2i.ZERO
var _side := 1
var _title: Label


func _init() -> void:
	set_anchors_preset(Control.PRESET_CENTER)
	grow_horizontal = Control.GROW_DIRECTION_BOTH
	grow_vertical = Control.GROW_DIRECTION_BOTH
	var column := UiKit.column(8)
	add_child(column)
	_title = UiKit.label("World map", 20, UiKit.ACCENT)
	column.add_child(_title)
	_grid = Control.new()
	_grid.custom_minimum_size = Vector2(520, 520)
	_grid.draw.connect(_draw_grid)
	column.add_child(_grid)
	column.add_child(UiKit.label("M or Esc to close · dark squares are still unexplored", 13, UiKit.MUTED))
	visible = false


func show_world(overworld: Dictionary) -> void:
	_zones = overworld.get("zones", [])
	_side = maxi(1, int(overworld.get("zonesPerSide", 1)))
	_here = Vector2i(int(overworld.get("zoneX", 0)), int(overworld.get("zoneY", 0)))
	_title.text = "World map · seed %s" % str(overworld.get("seed", ""))
	_grid.queue_redraw()


func _draw_grid() -> void:
	var reach := 3
	var min_x := maxi(0, _here.x - reach)
	var min_y := maxi(0, _here.y - reach)
	var max_x := mini(_side - 1, _here.x + reach)
	var max_y := mini(_side - 1, _here.y + reach)
	var columns := max_x - min_x + 1
	var rows := max_y - min_y + 1
	var cell := minf(_grid.size.x / columns, _grid.size.y / rows)
	var font := ThemeDB.fallback_font
	for y in range(min_y, max_y + 1):
		for x in range(min_x, max_x + 1):
			var at := Vector2(x - min_x, y - min_y) * cell
			_grid.draw_rect(Rect2(at + Vector2(1, 1), Vector2(cell - 2, cell - 2)), Color("1c1826"))
	for zone: Dictionary in _zones:
		var x := int(zone["x"])
		var y := int(zone["y"])
		if x < min_x or x > max_x or y < min_y or y > max_y:
			continue
		var at := Vector2(x - min_x, y - min_y) * cell
		var rect := Rect2(at + Vector2(1, 1), Vector2(cell - 2, cell - 2))
		_grid.draw_rect(rect, BIOMES.get(str(zone.get("biome", "")).to_lower(), Color("555555")))
		_grid.draw_string(font, at + Vector2(6, 20), "Lv %d" % int(zone.get("level", 1)), HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color(0, 0, 0, 0.75))
		var landmarks: Array = zone.get("landmarks", []) if zone.get("landmarks") is Array else []
		for index in range(landmarks.size()):
			_grid.draw_string(font, at + Vector2(6, 38 + index * 14), str(landmarks[index]), HORIZONTAL_ALIGNMENT_LEFT, cell - 10, 11, Color(0, 0, 0, 0.75))
		if x == _here.x and y == _here.y:
			_grid.draw_rect(rect, Color.WHITE, false, 3.0)
