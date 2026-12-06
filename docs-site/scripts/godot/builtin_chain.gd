extends SceneTree


func _init() -> void:
	for class_label: String in OS.get_cmdline_user_args():
		var chain: PackedStringArray = []
		var current: StringName = StringName(class_label)
		while current != &"":
			chain.append(String(current))
			current = ClassDB.get_parent_class(current)
		print("CHAIN ", " ".join(chain))
	quit()
