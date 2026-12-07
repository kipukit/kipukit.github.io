extends SceneTree


func _init() -> void:
	process_frame.connect(_dump, CONNECT_ONE_SHOT)


func _dump() -> void:
	if not ClassDB.class_exists(&"EventCompiler") and not _has_global_class(&"EventCompiler"):
		print("EVENT_KEYWORDS null")
		quit()
		return
	var compiler: Script = load(_global_class_path(&"EventCompiler"))
	var words: Dictionary = {
		"reserved": Array(compiler.RESERVED),
		"commands": Array(compiler.all_keywords()).filter(func(word: String) -> bool: return not compiler.RESERVED.has(word)),
		"conditions": Array(compiler.all_condition_keywords()),
	}
	print("EVENT_KEYWORDS ", JSON.stringify(words))
	quit()


func _has_global_class(class_label: StringName) -> bool:
	return not _global_class_path(class_label).is_empty()


func _global_class_path(class_label: StringName) -> String:
	for entry: Dictionary in ProjectSettings.get_global_class_list():
		if entry["class"] == class_label:
			return entry["path"]
	return ""
