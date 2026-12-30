class_name Models
extends RefCounted

const CELL := 4.0
const HERO_HEIGHT := 3.2
const HERO_SCALE := 1.3
const MONSTER_SCALE := 1.25
const SKELETON_HEIGHT := 2.7
const MODELS := "res://assets/models/"

const HERO_FILES := {
	"knight": "hero-knight", "berserker": "hero-berserker", "ranger": "hero-ranger", "rogue": "hero-rogue", "mage": "hero-mage",
}

const RIG_CLIPS := {
	"idle": "Idle", "walk": "Walking_A", "run": "Running_A", "attack": "1H_Melee_Attack_Chop",
	"hit": "Hit_A", "death": "Death_A", "spawn": "Spawn_Ground",
}

const SKELETON_CLIPS := {
	"idle": "Idle_Combat", "walk": "Walking_D_Skeletons", "run": "Walking_D_Skeletons", "attack": "1H_Melee_Attack_Chop",
	"hit": "Hit_A", "death": "Death_A", "spawn": "Spawn_Ground",
}

const CREATURE_CLIPS := {
	"idle": "Idle", "walk": "Walk", "run": "Walk", "attack": "Attack", "hit": "Hit", "death": "Death", "spawn": "Wake",
}

const CREATURES := {
	"mimic": ["mimic", 1.5, ""], "bat": ["bat", 1.7, ""], "slime": ["greenblob", 1.5, ""], "ghost": ["ghost-skull", 2.3, ""],
	"cyclops": ["cute-cyclops", 3.0, ""], "crab": ["cute-crab", 2.1, ""], "sand-crab": ["cute-crab", 1.5, "#f0b878"],
	"sporeling": ["mushnub", 1.6, ""], "drakeling": ["dragon", 1.9, ""], "salamander": ["dino", 2.2, "#ff8a5a"],
	"fire-imp": ["demon", 1.9, ""], "eel": ["fish", 1.8, ""], "gem-beetle": ["armabee", 1.7, "#7ae0d0"],
	"shardling": ["greenspikyblob", 1.9, "#8fe6ff"], "myconid": ["mushnub-evolved", 2.4, ""], "puffball": ["pinkblob", 1.5, ""],
	"harpy": ["squidle", 2.1, ""], "gargoyle": ["goleling", 2.3, "#9aa0aa"], "troll": ["orc-skull", 4.6, ""],
	"frost-yeti": ["yeti", 4.4, ""], "magma-golem": ["tribal", 4.6, ""], "kraken": ["cute-cthulhu", 4.6, ""],
	"crystal-golem": ["goleling-evolved", 4.4, "#8fe6ff"], "mushroom-king": ["mushroomking", 4.4, ""],
	"storm-griffin": ["alpaking-evolved", 4.2, ""], "custode": ["dragon-evolved", 5.6, ""],
	"spider": ["armabee", 2.1, "#3a2f3a"], "rat": ["monkroose", 1.9, "#8a7a6a"], "deer": ["alpaking-evolved", 2.2, "#b08a5a"],
	"rat-king": ["monkroose", 5.2, "#6a5a4a"], "spider-queen": ["armabee", 4.4, "#5a2a6a"], "dune-scorpion": ["cute-crab", 4.4, "#d8a868"],
}

const SKELETONS := {
	"black-knight": ["monster-black-knight", 1.5],
}

static var _rig_libraries := {}
static var _scenes := {}


static func tile_to_world(x: float, y: float, height := 0.0) -> Vector3:
	return Vector3(x * CELL, height, y * CELL)


static func world_to_tile(point: Vector3) -> Vector2:
	return Vector2(point.x / CELL, point.z / CELL)


static func hero_model(class_id: String) -> Dictionary:
	var file: String = HERO_FILES.get(class_id, "hero-knight")
	var root := _instance(file)
	root.scale = Vector3.ONE * HERO_SCALE
	var player := _attach_rig_animations(root)
	return {"root": root, "player": player, "clips": RIG_CLIPS}


static func merchant_model() -> Dictionary:
	var root := _instance("merchant")
	root.scale = Vector3.ONE * HERO_SCALE
	var player := _attach_rig_animations(root)
	return {"root": root, "player": player, "clips": RIG_CLIPS}


static func monster_model(kind: String) -> Dictionary:
	if CREATURES.has(kind):
		var entry: Array = CREATURES[kind]
		var root := _instance("monster-" + str(entry[0]))
		var height: float = float(entry[1]) * MONSTER_SCALE
		root.scale = Vector3.ONE * height
		if str(entry[2]) != "":
			_tint(root, Color(str(entry[2])))
		var player := root.find_child("AnimationPlayer", true, false) as AnimationPlayer
		return {"root": root, "player": player, "clips": CREATURE_CLIPS, "height": height}
	var skeleton: Array = SKELETONS.get(kind, ["monster-skeleton-minion", 1.0])
	var body := _instance(str(skeleton[0]))
	var tall: float = SKELETON_HEIGHT * float(skeleton[1]) * MONSTER_SCALE
	body.scale = Vector3.ONE * float(skeleton[1]) * MONSTER_SCALE
	var animations := _attach_rig_animations(body)
	return {"root": body, "player": animations, "clips": SKELETON_CLIPS, "height": tall}


static func play(model: Dictionary, clip: String, blend := 0.15, loop := true) -> void:
	var player: AnimationPlayer = model.get("player")
	if player == null:
		return
	var clips: Dictionary = model.get("clips", {})
	var name: String = clips.get(clip, clip)
	var found := _clip_name(player, name)
	if found == "":
		found = _clip_name(player, clips.get("idle", "Idle"))
	if found == "":
		return
	var animation := player.get_animation(found)
	if animation:
		animation.loop_mode = Animation.LOOP_LINEAR if loop else Animation.LOOP_NONE
	if player.current_animation == found and player.is_playing() and loop:
		return
	player.play(found, blend)


static func retarget(source: Animation, bones: Dictionary, skeleton_path: String) -> Animation:
	var animation := source.duplicate(true) as Animation
	for track in range(animation.get_track_count() - 1, -1, -1):
		var path := str(animation.track_get_path(track))
		var node_name := path.get_file()
		var bone: String = bones.get(node_name, "")
		if bone == "":
			animation.remove_track(track)
			continue
		animation.track_set_path(track, NodePath(skeleton_path + ":" + bone))
	return animation


static func _clip_name(player: AnimationPlayer, name: String) -> String:
	for library_name in player.get_animation_library_list():
		var full := name if library_name == "" else "%s/%s" % [library_name, name]
		if player.has_animation(full):
			return full
	return ""


static func _instance(file: String) -> Node3D:
	var path := MODELS + file + ".glb"
	if not _scenes.has(path):
		_scenes[path] = load(path)
	var scene: PackedScene = _scenes[path]
	return scene.instantiate() as Node3D


static func _tint(root: Node, color: Color) -> void:
	for mesh_instance in root.find_children("*", "MeshInstance3D", true, false):
		var mesh := (mesh_instance as MeshInstance3D).mesh
		if mesh == null:
			continue
		for surface in range(mesh.get_surface_count()):
			var material := mesh.surface_get_material(surface)
			if material is BaseMaterial3D:
				var tinted := material.duplicate() as BaseMaterial3D
				tinted.albedo_color = tinted.albedo_color * color
				(mesh_instance as MeshInstance3D).set_surface_override_material(surface, tinted)


static func _attach_rig_animations(root: Node3D) -> AnimationPlayer:
	var skeleton := root.find_child("Skeleton3D", true, false) as Skeleton3D
	if skeleton == null:
		return null
	var player := AnimationPlayer.new()
	player.name = "AnimationPlayer"
	root.add_child(player)
	player.root_node = player.get_path_to(root)
	var library := _rig_animations(skeleton, str(root.get_path_to(skeleton)))
	if library:
		player.add_animation_library("", library)
	return player


static func _rig_animations(skeleton: Skeleton3D, skeleton_path: String) -> AnimationLibrary:
	if _rig_libraries.has(skeleton_path):
		return _rig_libraries[skeleton_path]
	var source := _instance("animations")
	var source_player := source.find_child("AnimationPlayer", true, false) as AnimationPlayer
	if source_player == null:
		source.free()
		return null
	var bones := {}
	for index in range(skeleton.get_bone_count()):
		var bone := skeleton.get_bone_name(index)
		bones[bone.replace(".", "_")] = bone
		bones[bone] = bone
	var library := AnimationLibrary.new()
	for clip in source_player.get_animation_list():
		library.add_animation(clip, retarget(source_player.get_animation(clip), bones, skeleton_path))
	source.free()
	_rig_libraries[skeleton_path] = library
	return library
