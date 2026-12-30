extends Node

const RATE := 22050
const MIN_GAP_MS := 40
const VOICES := 12

var enabled := true
var _streams := {}
var _players: Array[AudioStreamPlayer] = []
var _next := 0
var _last := {}
var _random := RandomNumberGenerator.new()


func _ready() -> void:
	_random.seed = 4242
	for index in range(VOICES):
		var player := AudioStreamPlayer.new()
		player.volume_db = -6.0
		add_child(player)
		_players.append(player)


func play(name: String, strength := 1.0) -> void:
	if not enabled:
		return
	var now := Time.get_ticks_msec()
	if now - int(_last.get(name, -100000)) < MIN_GAP_MS:
		return
	_last[name] = now
	if not _streams.has(name):
		_streams[name] = build(name)
	var player := _players[_next]
	_next = (_next + 1) % _players.size()
	player.stream = _streams[name]
	player.pitch_scale = 1.0 if name in ["level", "coins"] else _random.randf_range(0.92, 1.08)
	player.volume_db = linear_to_db(clampf(strength, 0.3, 1.4) * _random.randf_range(0.85, 1.0)) - 6.0
	player.play()


static func build(name: String) -> AudioStreamWAV:
	var mix := PackedFloat32Array()
	mix.resize(int(RATE * 1.2))
	match name:
		"swing":
			_hiss(mix, "band", 900, 2600, 0.25, 0.02, 0.12)
		"hit":
			_tone(mix, "sine", 150, 55, 0.7, 0.004, 0.14)
			_hiss(mix, "low", 2400, 400, 0.45, 0.002, 0.09)
		"crit":
			_tone(mix, "sine", 180, 45, 0.85, 0.004, 0.2)
			_hiss(mix, "low", 4200, 500, 0.6, 0.002, 0.13)
			_tone(mix, "square", 1400, 700, 0.12, 0.002, 0.06)
		"miss":
			_hiss(mix, "band", 2200, 700, 0.18, 0.03, 0.16)
		"block":
			_tone(mix, "triangle", 980, 900, 0.32, 0.002, 0.22)
			_tone(mix, "triangle", 1470, 1350, 0.18, 0.002, 0.16)
			_hiss(mix, "high", 3000, 2000, 0.2, 0.001, 0.05)
		"hurt":
			_tone(mix, "saw", 110, 40, 0.35, 0.004, 0.2)
			_tone(mix, "sine", 90, 35, 0.8, 0.004, 0.22)
			_hiss(mix, "low", 900, 200, 0.4, 0.003, 0.12)
		"kill":
			_tone(mix, "sine", 160, 35, 0.8, 0.004, 0.3)
			_hiss(mix, "band", 1800, 200, 0.55, 0.004, 0.26)
			_hiss(mix, "high", 2500, 1200, 0.25, 0.002, 0.05, 0.05)
		"arrow":
			_tone(mix, "triangle", 560, 260, 0.3, 0.002, 0.12)
			_hiss(mix, "high", 3500, 5000, 0.15, 0.01, 0.12)
		"spell":
			_tone(mix, "sine", 300, 1200, 0.25, 0.03, 0.28)
			_tone(mix, "triangle", 600, 2400, 0.1, 0.03, 0.24, 0.02)
			_hiss(mix, "band", 1200, 5000, 0.15, 0.05, 0.25)
		"break":
			_hiss(mix, "high", 1800, 900, 0.5, 0.001, 0.07)
			_hiss(mix, "band", 700, 250, 0.45, 0.002, 0.18, 0.04)
			_tone(mix, "sine", 120, 50, 0.4, 0.003, 0.15)
		"coins":
			_tone(mix, "sine", 1800, 1750, 0.18, 0.002, 0.12)
			_tone(mix, "sine", 2400, 2350, 0.15, 0.002, 0.12, 0.06)
			_tone(mix, "sine", 3000, 2950, 0.12, 0.002, 0.16, 0.12)
		"level":
			_tone(mix, "triangle", 523, 523, 0.25, 0.01, 0.2)
			_tone(mix, "triangle", 659, 659, 0.25, 0.01, 0.2, 0.1)
			_tone(mix, "triangle", 784, 784, 0.25, 0.01, 0.2, 0.2)
			_tone(mix, "triangle", 1047, 1047, 0.28, 0.01, 0.4, 0.3)
		"fall":
			_tone(mix, "saw", 220, 40, 0.3, 0.01, 0.9)
			_tone(mix, "sine", 110, 30, 0.6, 0.01, 1.0)
	return _pack(mix)


static func _tone(mix: PackedFloat32Array, wave: String, from: float, to: float, gain: float, attack: float, decay: float, delay := 0.0) -> void:
	var start := int(delay * RATE)
	var length := int((attack + decay) * RATE)
	var phase := 0.0
	for index in range(length):
		var at := start + index
		if at >= mix.size():
			break
		var t := float(index) / RATE
		var share := t / (attack + decay)
		var frequency := from * pow(to / from, share)
		phase += frequency / RATE
		var cycle := fmod(phase, 1.0)
		var value := 0.0
		match wave:
			"sine":
				value = sin(TAU * phase)
			"square":
				value = 1.0 if cycle < 0.5 else -1.0
			"triangle":
				value = 4.0 * absf(cycle - 0.5) - 1.0
			"saw":
				value = 2.0 * cycle - 1.0
		mix[at] += value * gain * _envelope(t, attack, decay)


static func _hiss(mix: PackedFloat32Array, kind: String, from: float, to: float, gain: float, attack: float, decay: float, delay := 0.0) -> void:
	var random := RandomNumberGenerator.new()
	random.seed = int(from * 7 + to * 13 + delay * 1000)
	var start := int(delay * RATE)
	var length := int((attack + decay) * RATE)
	var low := 0.0
	var band := 0.0
	for index in range(length):
		var at := start + index
		if at >= mix.size():
			break
		var t := float(index) / RATE
		var cutoff := from * pow(to / from, t / (attack + decay))
		var f := clampf(2.0 * sin(PI * cutoff / RATE), 0.0, 0.99)
		var noise := random.randf_range(-1.0, 1.0)
		var high := noise - low - 0.7 * band
		band += f * high
		low += f * band
		var value := low
		if kind == "high":
			value = high
		elif kind == "band":
			value = band
		mix[at] += value * gain * _envelope(t, attack, decay)


static func _envelope(t: float, attack: float, decay: float) -> float:
	if t < attack:
		return t / attack
	return exp(-5.0 * (t - attack) / decay)


static func _pack(mix: PackedFloat32Array) -> AudioStreamWAV:
	var last := mix.size() - 1
	while last > 0 and absf(mix[last]) < 0.0005:
		last -= 1
	var data := PackedByteArray()
	data.resize((last + 1) * 2)
	for index in range(last + 1):
		data.encode_s16(index * 2, int(clampf(mix[index], -1.0, 1.0) * 32000.0))
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = RATE
	stream.stereo = false
	stream.data = data
	return stream
