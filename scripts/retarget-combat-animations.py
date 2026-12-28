"""Retarget Quaternius pistol clips onto Rocketbox and rebuild armed combat locomotion."""

import math
import bpy
from mathutils import Quaternion

ROCKETBOX = "/agent/repos/tmp-79556e113ca25f75/assets/animations/rocketbox-combat.glb"
UAL = "/tmp/ual1/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb"
OUT = "/tmp/phase86/rocketbox-combat-retarget.glb"

BONE_MAP = {
    "pelvis": "Bip01 Pelvis",
    "spine_01": "Bip01 Spine",
    "spine_02": "Bip01 Spine1",
    "spine_03": "Bip01 Spine2",
    "neck_01": "Bip01 Neck",
    "Head": "Bip01 Head",
    "clavicle_l": "Bip01 L Clavicle",
    "upperarm_l": "Bip01 L UpperArm",
    "lowerarm_l": "Bip01 L Forearm",
    "hand_l": "Bip01 L Hand",
    "clavicle_r": "Bip01 R Clavicle",
    "upperarm_r": "Bip01 R UpperArm",
    "lowerarm_r": "Bip01 R Forearm",
    "hand_r": "Bip01 R Hand",
    "thigh_l": "Bip01 L Thigh",
    "calf_l": "Bip01 L Calf",
    "foot_l": "Bip01 L Foot",
    "ball_l": "Bip01 L Toe0",
    "thigh_r": "Bip01 R Thigh",
    "calf_r": "Bip01 R Calf",
    "foot_r": "Bip01 R Foot",
    "ball_r": "Bip01 R Toe0",
    "thumb_01_l": "Bip01 L Finger0",
    "thumb_02_l": "Bip01 L Finger01",
    "thumb_03_l": "Bip01 L Finger02",
    "index_01_l": "Bip01 L Finger1",
    "index_02_l": "Bip01 L Finger11",
    "index_03_l": "Bip01 L Finger12",
    "middle_01_l": "Bip01 L Finger2",
    "middle_02_l": "Bip01 L Finger21",
    "middle_03_l": "Bip01 L Finger22",
    "ring_01_l": "Bip01 L Finger3",
    "ring_02_l": "Bip01 L Finger31",
    "ring_03_l": "Bip01 L Finger32",
    "pinky_01_l": "Bip01 L Finger4",
    "pinky_02_l": "Bip01 L Finger41",
    "pinky_03_l": "Bip01 L Finger42",
    "thumb_01_r": "Bip01 R Finger0",
    "thumb_02_r": "Bip01 R Finger01",
    "thumb_03_r": "Bip01 R Finger02",
    "index_01_r": "Bip01 R Finger1",
    "index_02_r": "Bip01 R Finger11",
    "index_03_r": "Bip01 R Finger12",
    "middle_01_r": "Bip01 R Finger2",
    "middle_02_r": "Bip01 R Finger21",
    "middle_03_r": "Bip01 R Finger22",
    "ring_01_r": "Bip01 R Finger3",
    "ring_02_r": "Bip01 R Finger31",
    "ring_03_r": "Bip01 R Finger32",
    "pinky_01_r": "Bip01 R Finger4",
    "pinky_02_r": "Bip01 R Finger41",
    "pinky_03_r": "Bip01 R Finger42",
}

CHILD = {
    "clavicle_l": "upperarm_l",
    "upperarm_l": "lowerarm_l",
    "lowerarm_l": "hand_l",
    "hand_l": "middle_01_l",
    "clavicle_r": "upperarm_r",
    "upperarm_r": "lowerarm_r",
    "lowerarm_r": "hand_r",
    "hand_r": "middle_01_r",
    "thumb_01_l": "thumb_02_l",
    "thumb_02_l": "thumb_03_l",
    "index_01_l": "index_02_l",
    "index_02_l": "index_03_l",
    "middle_01_l": "middle_02_l",
    "middle_02_l": "middle_03_l",
    "ring_01_l": "ring_02_l",
    "ring_02_l": "ring_03_l",
    "pinky_01_l": "pinky_02_l",
    "pinky_02_l": "pinky_03_l",
    "thumb_01_r": "thumb_02_r",
    "thumb_02_r": "thumb_03_r",
    "index_01_r": "index_02_r",
    "index_02_r": "index_03_r",
    "middle_01_r": "middle_02_r",
    "middle_02_r": "middle_03_r",
    "ring_01_r": "ring_02_r",
    "ring_02_r": "ring_03_r",
    "pinky_01_r": "pinky_02_r",
    "pinky_02_r": "pinky_03_r",
}

ALIGN_ORDER = [
    "clavicle_l",
    "upperarm_l",
    "lowerarm_l",
    "hand_l",
    "thumb_01_l",
    "thumb_02_l",
    "index_01_l",
    "index_02_l",
    "middle_01_l",
    "middle_02_l",
    "ring_01_l",
    "ring_02_l",
    "pinky_01_l",
    "pinky_02_l",
    "clavicle_r",
    "upperarm_r",
    "lowerarm_r",
    "hand_r",
    "thumb_01_r",
    "thumb_02_r",
    "index_01_r",
    "index_02_r",
    "middle_01_r",
    "middle_02_r",
    "ring_01_r",
    "ring_02_r",
    "pinky_01_r",
    "pinky_02_r",
]

POSE_ORDER = [
    "pelvis",
    "spine_01",
    "spine_02",
    "spine_03",
    "neck_01",
    "Head",
    "clavicle_l",
    "upperarm_l",
    "lowerarm_l",
    "hand_l",
    "thumb_01_l",
    "thumb_02_l",
    "thumb_03_l",
    "index_01_l",
    "index_02_l",
    "index_03_l",
    "middle_01_l",
    "middle_02_l",
    "middle_03_l",
    "ring_01_l",
    "ring_02_l",
    "ring_03_l",
    "pinky_01_l",
    "pinky_02_l",
    "pinky_03_l",
    "clavicle_r",
    "upperarm_r",
    "lowerarm_r",
    "hand_r",
    "thumb_01_r",
    "thumb_02_r",
    "thumb_03_r",
    "index_01_r",
    "index_02_r",
    "index_03_r",
    "middle_01_r",
    "middle_02_r",
    "middle_03_r",
    "ring_01_r",
    "ring_02_r",
    "ring_03_r",
    "pinky_01_r",
    "pinky_02_r",
    "pinky_03_r",
    "thigh_l",
    "calf_l",
    "foot_l",
    "ball_l",
    "thigh_r",
    "calf_r",
    "foot_r",
    "ball_r",
]

ARM_BONES = [BONE_MAP[name] for name in POSE_ORDER if name.startswith(("clavicle", "upperarm", "lowerarm", "hand", "thumb", "index", "middle", "ring", "pinky"))]

CLIP_SOURCES = {
    "idle": "Pistol_Idle_Loop_Armature",
    "aim": "Pistol_Aim_Neutral_Armature",
    "shoot": "Pistol_Shoot_Armature",
    "reload": "Pistol_Reload_Armature",
}

LOCOMOTION = [
    "walk_fwd",
    "walk_back",
    "walk_left",
    "walk_right",
    "run_fwd",
    "run_back",
    "run_left",
    "run_right",
    "crouch_idle",
    "crouch_walk",
    "jump",
]

EXPORT_CLIPS = [
    "idle",
    "hold",
    "aim",
    "shoot",
    "reload",
    "aim_full",
    "shoot_full",
    "reload_full",
    "walk_fwd",
    "walk_back",
    "walk_left",
    "walk_right",
    "run_fwd",
    "run_back",
    "run_left",
    "run_right",
    "crouch_idle",
    "crouch_walk",
    "jump",
    "death",
]


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def reset_pose(arm):
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
        pb.location = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)
    bpy.context.view_layer.update()


def world_rot(arm, name):
    return (arm.matrix_world @ arm.pose.bones[name].matrix).to_quaternion()


def child_dir(arm, bone, child):
    head = arm.matrix_world @ arm.pose.bones[bone].head
    tip = arm.matrix_world @ arm.pose.bones[child].head
    return (tip - head).normalized()


def set_world_rot(arm, name, quat):
    pb = arm.pose.bones[name]
    desired = (arm.matrix_world.inverted().to_quaternion() @ quat).to_matrix().to_4x4()
    desired.translation = pb.matrix.translation
    pb.matrix = desired
    bpy.context.view_layer.update()


def point_child(arm, bone, child, desired):
    current = child_dir(arm, bone, child)
    if current.length < 0.5 or desired.length < 0.5:
        return
    swing = current.rotation_difference(desired)
    set_world_rot(arm, bone, swing @ world_rot(arm, bone))


def assign_action(arm, action):
    if arm.animation_data is None:
        arm.animation_data_create()
    arm.animation_data.action = action


def frame_range(action):
    start, end = action.frame_range
    start_i, end_i = int(math.floor(start)), int(math.ceil(end))
    if end_i - start_i < 2:
        raise RuntimeError(f"{action.name} has too few frames: {start_i}-{end_i}")
    return start_i, end_i


def key_bones(arm, frame, names):
    for name in names:
        pb = arm.pose.bones.get(name)
        if not pb:
            continue
        pb.rotation_mode = "QUATERNION"
        pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        pb.keyframe_insert(data_path="location", frame=frame)


def align_reference(src, dst):
    reset_pose(src)
    reset_pose(dst)
    for src_bone in ALIGN_ORDER:
        src_child = CHILD[src_bone]
        dst_bone = BONE_MAP[src_bone]
        dst_child = BONE_MAP[src_child]
        if src_bone not in src.pose.bones or dst_bone not in dst.pose.bones:
            continue
        if src_child not in src.pose.bones or dst_child not in dst.pose.bones:
            continue
        point_child(dst, dst_bone, dst_child, child_dir(src, src_bone, src_child))
    ref_src = {name: world_rot(src, name) for name in BONE_MAP if name in src.pose.bones}
    ref_dst = {BONE_MAP[name]: world_rot(dst, BONE_MAP[name]) for name in BONE_MAP if BONE_MAP[name] in dst.pose.bones}
    # Unaligned bones keep their bind reference.
    reset_pose(src)
    reset_pose(dst)
    for name, dst_name in BONE_MAP.items():
        if name not in ref_src and name in src.pose.bones:
            ref_src[name] = world_rot(src, name)
        if dst_name not in ref_dst and dst_name in dst.pose.bones:
            ref_dst[dst_name] = world_rot(dst, dst_name)
    return ref_src, ref_dst


def retarget_clip(src, dst, src_action, name, ref_src, ref_dst):
    assign_action(src, src_action)
    start, end = frame_range(src_action)
    action = bpy.data.actions.new(name)
    assign_action(dst, action)
    mapped = [BONE_MAP[src_name] for src_name in POSE_ORDER if src_name in src.pose.bones and BONE_MAP[src_name] in dst.pose.bones]
    src_rest_z = (src.matrix_world @ src.data.bones["pelvis"].head_local).z
    dst_rest_z = (dst.matrix_world @ dst.data.bones["Bip01 Pelvis"].head_local).z
    height_scale = dst_rest_z / max(src_rest_z, 0.001)

    for frame in range(start, end + 1):
        bpy.context.scene.frame_set(frame)
        bpy.context.view_layer.update()
        reset_pose(dst)
        assign_action(dst, action)
        for src_name in POSE_ORDER:
            dst_name = BONE_MAP.get(src_name)
            if not dst_name or src_name not in src.pose.bones or dst_name not in dst.pose.bones:
                continue
            delta = world_rot(src, src_name) @ ref_src[src_name].inverted()
            set_world_rot(dst, dst_name, delta @ ref_dst[dst_name])
        src_z = (src.matrix_world @ src.pose.bones["pelvis"].head).z
        dz = (src_z - src_rest_z) * height_scale
        dst.pose.bones["Bip01 Pelvis"].location = (0.0, 0.0, dz)
        bpy.context.view_layer.update()
        key_bones(dst, frame, mapped)
    action.use_fake_user = True
    print("retargeted", name, "frames", start, end)
    return action


def overlay_arms(dst, loco_action, upper_action, name):
    loco_start, loco_end = frame_range(loco_action)
    upper_start, upper_end = frame_range(upper_action)
    upper_len = max(1, upper_end - upper_start)
    action = bpy.data.actions.new(name)
    bones = [pb.name for pb in dst.pose.bones]
    for frame in range(loco_start, loco_end + 1):
        assign_action(dst, loco_action)
        bpy.context.scene.frame_set(frame)
        bpy.context.view_layer.update()
        lower = {pb.name: (pb.rotation_quaternion.copy(), pb.location.copy()) for pb in dst.pose.bones}
        upper_frame = upper_start + ((frame - loco_start) % upper_len)
        assign_action(dst, upper_action)
        bpy.context.scene.frame_set(upper_frame)
        bpy.context.view_layer.update()
        arms = {bone: dst.pose.bones[bone].rotation_quaternion.copy() for bone in ARM_BONES if bone in dst.pose.bones}
        assign_action(dst, action)
        reset_pose(dst)
        assign_action(dst, action)
        for bone, (rot, loc) in lower.items():
            pb = dst.pose.bones[bone]
            pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion = rot
            pb.location = loc
        for bone, rot in arms.items():
            dst.pose.bones[bone].rotation_quaternion = rot
        # Do not refresh the view layer here. The destination action would
        # re-evaluate and overwrite the locomotion pose before it is keyed.
        key_bones(dst, frame, bones)
    action.use_fake_user = True
    print("armed", name)
    return action


def strip_body(dst, src_action, name):
    action = bpy.data.actions.new(name)
    start, end = frame_range(src_action)
    for frame in range(start, end + 1):
        assign_action(dst, src_action)
        bpy.context.scene.frame_set(frame)
        bpy.context.view_layer.update()
        arms = {bone: dst.pose.bones[bone].rotation_quaternion.copy() for bone in ARM_BONES if bone in dst.pose.bones}
        assign_action(dst, action)
        reset_pose(dst)
        assign_action(dst, action)
        for bone, rot in arms.items():
            pb = dst.pose.bones[bone]
            pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion = rot
        key_bones(dst, frame, list(arms))
    action.use_fake_user = True
    return action


def export_library(dst, path):
    keep = set(EXPORT_CLIPS)
    for action in list(bpy.data.actions):
        if action.name not in keep:
            bpy.data.actions.remove(action)
    for obj in list(bpy.data.objects):
        if obj != dst:
            bpy.data.objects.remove(obj, do_unlink=True)
    if dst.animation_data is None:
        dst.animation_data_create()
    dst.animation_data.action = None
    while dst.animation_data.nla_tracks:
        dst.animation_data.nla_tracks.remove(dst.animation_data.nla_tracks[0])
    for clip in EXPORT_CLIPS:
        action = bpy.data.actions[clip]
        track = dst.animation_data.nla_tracks.new()
        track.name = clip
        track.strips.new(clip, int(action.frame_range[0]), action)
    bpy.ops.object.select_all(action="DESELECT")
    dst.select_set(True)
    bpy.context.view_layer.objects.active = dst
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_nla_strips=True,
        export_force_sampling=True,
        export_skins=True,
        export_morph=False,
        export_apply=False,
    )


def main():
    clear_scene()
    bpy.context.scene.render.fps = 30
    bpy.ops.import_scene.gltf(filepath=ROCKETBOX)
    dst = next(obj for obj in bpy.data.objects if obj.type == "ARMATURE")
    original = {action.name.replace("_Bip01", ""): action for action in bpy.data.actions}
    for loco in LOCOMOTION:
        if loco not in original:
            raise RuntimeError(f"Locomotion source is missing clip {loco}.")
        frame_range(original[loco])

    bpy.ops.import_scene.gltf(filepath=UAL)
    src = next(obj for obj in bpy.data.objects if obj.type == "ARMATURE" and obj != dst)
    ref_src, ref_dst = align_reference(src, dst)

    rebuilt = {}
    for clip, source_name in CLIP_SOURCES.items():
        rebuilt[clip] = retarget_clip(src, dst, bpy.data.actions[source_name], clip, ref_src, ref_dst)

    rebuilt["hold"] = strip_body(dst, rebuilt["idle"], "hold")
    rebuilt["aim_upper"] = strip_body(dst, rebuilt["aim"], "aim_upper")
    rebuilt["shoot_upper"] = strip_body(dst, rebuilt["shoot"], "shoot_upper")
    rebuilt["reload_upper"] = strip_body(dst, rebuilt["reload"], "reload_upper")

    for loco in LOCOMOTION:
        rebuilt[loco] = overlay_arms(dst, original[loco], rebuilt["idle"], loco)

    death = original["death"]
    death.name = "death"
    rebuilt["death"] = death

    rebuilt["aim"].name = "aim_full"
    rebuilt["shoot"].name = "shoot_full"
    rebuilt["reload"].name = "reload_full"
    rebuilt["aim_upper"].name = "aim"
    rebuilt["shoot_upper"].name = "shoot"
    rebuilt["reload_upper"].name = "reload"

    export_library(dst, OUT)
    print("wrote", OUT)


if __name__ == "__main__":
    main()
