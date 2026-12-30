class_name Minimap
extends Control

const SIZE := 180.0

var _texture: ImageTexture
var _width := 1
var _height := 1
var hero := Vector2.ZERO
var allies: Array[Vector2] = []
var monsters: Array[Vector2] = []
var sites: Array = []


func _init() -> void:
	custom_minimum_size = Vector2(SIZE, SIZE)
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func set_map(rows: Array, biomes: Array) -> void:
	_height = maxi(1, rows.size())
	_width = maxi(1, (rows[0] as String).length() if not rows.is_empty() else 1)
	var image := Image.create(_width, _height, false, Image.FORMAT_RGBA8)
	for y in range(rows.size()):
		var row: String = rows[y]
		for x in range(row.length()):
			image.set_pixel(x, y, _color(row[x], _letter(biomes, x, y)))
	_texture = ImageTexture.create_from_image(image)
	queue_redraw()


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color(0, 0, 0, 0.55))
	if _texture == null:
		return
	draw_texture_rect(_texture, Rect2(Vector2(4, 4), size - Vector2(8, 8)), false)
	for site: Dictionary in sites:
		_dot(Vector2(float(site["x"]), float(site["y"])), Color("ffd27a"), 3.0)
	for monster in monsters:
		_dot(monster, Color("ff5a4a"), 2.0)
	for ally in allies:
		_dot(ally, Color("7ac8ff"), 2.5)
	_dot(hero, Color.WHITE, 3.5)


func _dot(at: Vector2, color: Color, radius: float) -> void:
	var inner := size - Vector2(8, 8)
	var point := Vector2(4, 4) + Vector2((at.x + 0.5) / _width * inner.x, (at.y + 0.5) / _height * inner.y)
	if point.x < 0 or point.y < 0 or point.x > size.x or point.y > size.y:
		return
	draw_circle(point, radius, color)


func _letter(rows: Array, x: int, y: int) -> String:
	if y < rows.size():
		var row: String = rows[y]
		if x < row.length():
			return row[x]
	return "f"


static func _color(tile: String, biome: String) -> Color:
	match tile:
		"#":
			return Color("3a3640")
		"~", "^", "v", "<", ">":
			return Color("3a6ab5")
		"L":
			return Color("e0501a")
		"o":
			return (Terrain.LEAVES.get(biome, Terrain.LEAVES["f"]) as Color).darkened(0.2)
		"B", "D":
			return Color("8a6a4a")
		"C":
			return Color("8fe6ff")
	return Terrain.GROUND.get(biome, Terrain.GROUND["f"])
