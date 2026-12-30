class_name Terrain
extends Node3D

const CELL := Models.CELL
const SOLID := ["#", "o", "C", "F", "B"]

const GROUND := {
	"f": Color("6fa65a"), "s": Color("5f7d4c"), "n": Color("e6edf2"), "c": Color("8c9a74"), "d": Color("dcc283"), "v": Color("4d3d38"),
}
const ROCK := {
	"f": Color("8d8a84"), "s": Color("6f7466"), "n": Color("aeb8c4"), "c": Color("9a948c"), "d": Color("c29a64"), "v": Color("3a2e2c"),
}
const LEAVES := {
	"f": Color("3f8a3a"), "s": Color("4a6a32"), "n": Color("2f6a4a"), "c": Color("4f8a44"), "d": Color("5a9a4a"), "v": Color("3a3230"),
}
const WATER := Color("3a7bd5")
const LAVA := Color("ff5a1a")
const SPORES := Color("8a5aa8")
const STRUCTURE := Color("8a6a4a")
const CRYSTAL := Color("8fe6ff")
const VEIL := Color("2a2438")

var map: Array = []
var biomes: Array = []
var _around := {}
var _blocks: Array[Node3D] = []
var _material: StandardMaterial3D
var _noise := FastNoiseLite.new()
var _glow: StandardMaterial3D


func _init() -> void:
	_noise.frequency = 0.09
	_noise.seed = 7
	_material = StandardMaterial3D.new()
	_material.vertex_color_use_as_albedo = true
	_material.roughness = 0.9
	_glow = StandardMaterial3D.new()
	_glow.vertex_color_use_as_albedo = true
	_glow.emission_enabled = true
	_glow.emission = Color(1.0, 0.45, 0.15)
	_glow.emission_energy_multiplier = 1.6


func build(welcome: Dictionary) -> void:
	for block in _blocks:
		block.queue_free()
	_blocks.clear()
	_around.clear()
	map = welcome.get("map", [])
	var overworld: Variant = welcome.get("overworld")
	biomes = []
	var resources: Array = []
	if overworld is Dictionary:
		biomes = overworld.get("biomes", [])
		resources = overworld.get("resources", []) if overworld.get("resources") is Array else []
	_add_block(Vector2i.ZERO, map, biomes, resources)
	if overworld is Dictionary and overworld.get("neighbours") is Array:
		for neighbour: Dictionary in overworld["neighbours"]:
			var offset := Vector2i(int(neighbour["x"]), int(neighbour["y"]))
			var rows: Array = neighbour.get("map", [])
			_remember(offset, rows)
			_add_block(offset, rows, neighbour.get("biomes", []), neighbour.get("resources", []) if neighbour.get("resources") is Array else [])


func set_tile(x: int, y: int, symbol: String) -> void:
	if y < 0 or y >= map.size():
		return
	var row: String = map[y]
	if x < 0 or x >= row.length():
		return
	map[y] = row.substr(0, x) + symbol + row.substr(x + 1)


func rebuild_center(resources: Array) -> void:
	if _blocks.is_empty():
		return
	_blocks[0].queue_free()
	var block := _make_block(Vector2i.ZERO, map, biomes, resources)
	_blocks[0] = block


func tile_at(x: int, y: int) -> String:
	if y >= 0 and y < map.size():
		var row: String = map[y]
		if x >= 0 and x < row.length():
			return row[x]
	return _around.get(Vector2i(x, y), "")


func is_solid(x: int, y: int) -> bool:
	var tile := tile_at(x, y)
	return tile == "" or SOLID.has(tile)


func biome_at(x: int, y: int) -> String:
	if y >= 0 and y < biomes.size():
		var row: String = biomes[y]
		if x >= 0 and x < row.length():
			return row[x]
	return "f"


func _remember(offset: Vector2i, rows: Array) -> void:
	for y in range(rows.size()):
		var row: String = rows[y]
		for x in range(row.length()):
			_around[Vector2i(offset.x + x, offset.y + y)] = row[x]


func _add_block(offset: Vector2i, rows: Array, biome_rows: Array, resource_rows: Array) -> void:
	_blocks.append(_make_block(offset, rows, biome_rows, resource_rows))


func _make_block(offset: Vector2i, rows: Array, biome_rows: Array, resource_rows: Array) -> Node3D:
	var block := Node3D.new()
	block.name = "Block_%d_%d" % [offset.x, offset.y]
	block.position = Vector3(offset.x * CELL, 0, offset.y * CELL)
	add_child(block)
	var ground: Array = []
	var glowing: Array = []
	var walls: Array = []
	var trunks: Array = []
	var crowns: Array = []
	var pines: Array = []
	var cacti: Array = []
	var rocks: Array = []
	var crystals: Array = []
	for y in range(rows.size()):
		var row: String = rows[y]
		for x in range(row.length()):
			var tile := row[x]
			var biome := _letter(biome_rows, x, y)
			var shade := 1.0 + 0.07 * _noise.get_noise_2d(offset.x + x, offset.y + y)
			var place := Vector3(x * CELL, 0, y * CELL)
			match tile:
				"~", "^", "v", "<", ">":
					ground.append([place + Vector3(0, -0.45, 0), WATER * shade])
				"L":
					glowing.append([place + Vector3(0, -0.2, 0), LAVA])
				"S":
					ground.append([place, SPORES * shade])
				"D":
					ground.append([place, STRUCTURE.lightened(0.2)])
				"F":
					ground.append([place, VEIL])
					walls.append([place, VEIL, 1.6])
				"B":
					ground.append([place, STRUCTURE])
					walls.append([place, STRUCTURE, 1.5])
				"#":
					ground.append([place, GROUND.get(biome, GROUND["f"]) * shade])
					walls.append([place, ROCK.get(biome, ROCK["f"]) * shade, 2.4 + _hash(offset.x + x, offset.y + y, 7)])
				"C":
					ground.append([place, GROUND.get(biome, GROUND["f"]) * shade])
					crystals.append([place, CRYSTAL])
				"o":
					ground.append([place, GROUND.get(biome, GROUND["f"]) * shade])
					if _letter(resource_rows, x, y, "") == "t" or (_letter(resource_rows, x, y, "") == "" and _hash(offset.x + x, offset.y + y, 20) < 0.7):
						var tall := 0.85 + 0.35 * _hash(offset.x + x, offset.y + y, 9)
						var leaves: Color = LEAVES.get(biome, LEAVES["f"]) * (0.85 + 0.3 * _hash(offset.x + x, offset.y + y, 13))
						var spot := place + Vector3((_hash(offset.x + x, offset.y + y, 15) - 0.5) * 1.2, 0, (_hash(offset.x + x, offset.y + y, 17) - 0.5) * 1.2)
						match biome:
							"d":
								cacti.append([spot, Color("5f9a4a") * shade, tall])
							"v":
								trunks.append([spot, Color("2e2624"), tall * 1.3])
							"n", "s":
								trunks.append([spot, Color("5a4030"), tall * 0.6])
								pines.append([spot, leaves, tall])
							_:
								trunks.append([spot, Color("6a4a32"), tall])
								crowns.append([spot, leaves, tall])
					else:
						rocks.append([place, ROCK.get(biome, ROCK["f"]) * shade, 0.8 + 0.5 * _hash(offset.x + x, offset.y + y, 11)])
				_:
					ground.append([place, GROUND.get(biome, GROUND["f"]) * shade])
	_multimesh(block, _box(Vector3(CELL, 0.4, CELL)), _material, ground, func(entry: Array) -> Transform3D:
		return Transform3D(Basis(), entry[0] + Vector3(0, -0.2, 0)))
	_multimesh(block, _box(Vector3(CELL, 0.4, CELL)), _glow, glowing, func(entry: Array) -> Transform3D:
		return Transform3D(Basis(), entry[0] + Vector3(0, -0.2, 0)))
	_multimesh(block, _box(Vector3(CELL, 1.0, CELL)), _material, walls, func(entry: Array) -> Transform3D:
		var height: float = entry[2] * CELL * 0.5
		return Transform3D(Basis().scaled(Vector3(1, height, 1)), entry[0] + Vector3(0, height * 0.5, 0)))
	_multimesh(block, _cylinder(0.35, 0.5, 2.6), _material, trunks, func(entry: Array) -> Transform3D:
		var tall: float = entry[2]
		return Transform3D(Basis().scaled(Vector3(1, tall, 1)), entry[0] + Vector3(0, 1.3 * tall, 0)))
	_multimesh(block, _crown(), _material, crowns, func(entry: Array) -> Transform3D:
		var tall: float = entry[2]
		return Transform3D(Basis().scaled(Vector3(tall, tall, tall)), entry[0] + Vector3(0, 3.3 * tall, 0)))
	_multimesh(block, _cone(1.4, 3.6), _material, pines, func(entry: Array) -> Transform3D:
		var tall: float = entry[2]
		return Transform3D(Basis().scaled(Vector3(tall, tall, tall)), entry[0] + Vector3(0, 3.1 * tall, 0)))
	_multimesh(block, _cylinder(0.45, 0.5, 3.0), _material, cacti, func(entry: Array) -> Transform3D:
		var tall: float = entry[2]
		return Transform3D(Basis().scaled(Vector3(1, tall, 1)), entry[0] + Vector3(0, 1.5 * tall, 0)))
	_multimesh(block, _rock(), _material, rocks, func(entry: Array) -> Transform3D:
		var size: float = entry[2]
		return Transform3D(Basis().scaled(Vector3(size * 1.3, size * 0.9, size * 1.1)), entry[0] + Vector3(0, 0.4 * size, 0)))
	_multimesh(block, _cone(0.9, 3.2), _material, crystals, func(entry: Array) -> Transform3D:
		return Transform3D(Basis(), entry[0] + Vector3(0, 1.6, 0)))
	return block


func _multimesh(block: Node3D, mesh: Mesh, material: Material, entries: Array, place: Callable) -> void:
	if entries.is_empty():
		return
	var multi := MultiMesh.new()
	multi.transform_format = MultiMesh.TRANSFORM_3D
	multi.use_colors = true
	multi.mesh = mesh
	multi.instance_count = entries.size()
	for index in range(entries.size()):
		var entry: Array = entries[index]
		multi.set_instance_transform(index, place.call(entry))
		multi.set_instance_color(index, (entry[1] as Color).srgb_to_linear())
	var instance := MultiMeshInstance3D.new()
	instance.multimesh = multi
	instance.material_override = material
	block.add_child(instance)


func _letter(rows: Array, x: int, y: int, fallback := "f") -> String:
	if y >= 0 and y < rows.size():
		var row: String = rows[y]
		if x >= 0 and x < row.length():
			return row[x]
	return fallback


static func _hash(x: int, y: int, salt: int) -> float:
	var value := (x * 374761393 + y * 668265263 + salt * 2147483647) & 0x7fffffff
	value = ((value ^ (value >> 13)) * 1274126177) & 0x7fffffff
	return float(value % 10000) / 10000.0


static func _box(size: Vector3) -> Mesh:
	var mesh := BoxMesh.new()
	mesh.size = size
	return mesh


static func _cylinder(top: float, bottom: float, height: float) -> Mesh:
	var mesh := CylinderMesh.new()
	mesh.top_radius = top
	mesh.bottom_radius = bottom
	mesh.height = height
	mesh.radial_segments = 8
	return mesh


static func _cone(radius: float, height: float) -> Mesh:
	var mesh := CylinderMesh.new()
	mesh.top_radius = 0.0
	mesh.bottom_radius = radius
	mesh.height = height
	mesh.radial_segments = 8
	return mesh


static func _crown() -> Mesh:
	var mesh := SphereMesh.new()
	mesh.radius = 1.35
	mesh.height = 2.5
	mesh.radial_segments = 8
	mesh.rings = 5
	return mesh


static func _rock() -> Mesh:
	var mesh := SphereMesh.new()
	mesh.radius = 1.0
	mesh.height = 1.6
	mesh.radial_segments = 7
	mesh.rings = 4
	return mesh
