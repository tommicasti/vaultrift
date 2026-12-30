class_name Prediction
extends RefCounted

const TRUNK_RADIUS := 0.18
const WADING_FACTOR := 0.65
const SWIM_FACTOR := 0.45
const SNAP_DISTANCE := 1.5
const DEAD_ZONE := 0.04
const RECONCILE_SHARE := 0.35

var position := Vector2.ZERO
var radius := 0.35
var outdoor := true
var tile_at: Callable


func reset(at: Vector2) -> void:
	position = at


func step(move: Vector2, speed: float, delta: float) -> void:
	if move == Vector2.ZERO:
		return
	var factor := 1.0
	var here := _tile(roundi(position.x), roundi(position.y))
	if here == "~":
		factor = SWIM_FACTOR if is_deep_water(position) else WADING_FACTOR
	var travel := move.normalized() * speed * factor * delta
	position = slide(position, travel)


func reconcile(server: Vector2) -> void:
	var gap := server - position
	if gap.length() > SNAP_DISTANCE:
		position = server
	elif gap.length() > DEAD_ZONE:
		position += gap * RECONCILE_SHARE


func slide(from: Vector2, travel: Vector2) -> Vector2:
	var at := from
	if travel.x != 0.0 and not hits_wall(Vector2(at.x + travel.x, at.y)):
		at.x += travel.x
	if travel.y != 0.0 and not hits_wall(Vector2(at.x, at.y + travel.y)):
		at.y += travel.y
	return at


func hits_wall(center: Vector2) -> bool:
	var from_x := floori(center.x - radius + 0.5)
	var to_x := floori(center.x + radius + 0.5)
	var from_y := floori(center.y - radius + 0.5)
	var to_y := floori(center.y + radius + 0.5)
	for y in range(from_y, to_y + 1):
		for x in range(from_x, to_x + 1):
			var tile := _tile(x, y)
			if not (tile == "" or Terrain.SOLID.has(tile)):
				continue
			if outdoor and tile == "o":
				if center.distance_to(Vector2(x, y)) < radius + TRUNK_RADIUS:
					return true
				continue
			var nearest := Vector2(clampf(center.x, x - 0.5, x + 0.5), clampf(center.y, y - 0.5, y + 0.5))
			if center.distance_squared_to(nearest) < radius * radius:
				return true
	return false


func is_deep_water(at: Vector2) -> bool:
	var x := roundi(at.x)
	var y := roundi(at.y)
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			if _tile(x + dx, y + dy) != "~":
				return false
	return true


func _tile(x: int, y: int) -> String:
	return tile_at.call(x, y) if tile_at.is_valid() else ""
