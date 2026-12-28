import bpy
from pathlib import Path

ROOT = Path("/agent/repos/tmp-79556e113ca25f75/assets/characters")


def decimate(src, dst, ratio):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(src))
    for obj in list(bpy.data.objects):
        if obj.type != "MESH":
            continue
        bpy.ops.object.select_all(action="DESELECT")
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        if obj.data.shape_keys:
            obj.shape_key_clear()
        mod = obj.modifiers.new("lod2", "DECIMATE")
        mod.ratio = ratio
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
    tris = 0
    for obj in bpy.data.objects:
        if obj.type == "MESH" and obj.data:
            obj.data.calc_loop_triangles()
            tris += len(obj.data.loop_triangles)
    bpy.ops.export_scene.gltf(
        filepath=str(dst),
        export_format="GLB",
        export_animations=False,
        export_skins=True,
        export_morph=False,
        export_apply=False,
    )
    print(dst.name, "tris", tris)


decimate(ROOT / "vesper-lod1.glb", Path("/tmp/phase86/vesper-lod2.glb"), 0.48)
decimate(ROOT / "aegis-lod1.glb", Path("/tmp/phase86/aegis-lod2.glb"), 0.48)
