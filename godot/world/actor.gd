class_name Actor
extends Node3D

const FOLLOW_RATE := 14.0
const TURN_RATE := 12.0

var model: Dictionary = {}
var target := Vector3.ZERO
var facing := 0.0
var moving := false
var dead := false
var height := 3.0
var _action := ""
var _action_left := 0.0
var _placed := false


func setup(made: Dictionary, model_height: float) -> void:
	model = made
	height = model_height
	add_child(made["root"])
	Models.play(model, "idle")


func place(at: Vector3, angle: float) -> void:
	target = at
	facing = angle
	if not _placed:
		position = at
		rotation.y = angle
		_placed = true


func act(clip: String, seconds: float) -> void:
	if dead:
		return
	_action = clip
	_action_left = seconds
	Models.play(model, clip, 0.08, false)


func die() -> void:
	if dead:
		return
	dead = true
	_action = ""
	Models.play(model, "death", 0.1, false)


func revive() -> void:
	dead = false
	Models.play(model, "idle")


func _process(delta: float) -> void:
	position = position.lerp(target, 1.0 - exp(-FOLLOW_RATE * delta))
	rotation.y = lerp_angle(rotation.y, facing, 1.0 - exp(-TURN_RATE * delta))
	if dead:
		return
	if _action_left > 0.0:
		_action_left -= delta
		if _action_left > 0.0:
			return
		_action = ""
	Models.play(model, "walk" if moving else "idle")
