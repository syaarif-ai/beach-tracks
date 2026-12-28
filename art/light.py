# Makes lighter copies of our models for phones: fewer triangles, same shapes and colours.
# blender -b --factory-startup -P art/light.py      (run it again after beach.py or kids.py)
import bpy, os
MODELS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib', 'models')
os.makedirs(os.path.join(MODELS, 'light'), exist_ok=True)

for source, name, keep in (('beach', 'beach', 0.22), ('kids/girl', 'girl', 0.3), ('kids/boy', 'boy', 0.3)):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, source + '.glb'), merge_vertices=True)
    before = after = 0
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        n = len(o.data.polygons); before += n
        if n > 700: # small things stay as they are
            m = o.modifiers.new('fewer', 'DECIMATE'); m.ratio = max(keep, 500 / n)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.modifier_apply(modifier=m.name)
        after += len(o.data.polygons)
    bpy.ops.export_scene.gltf(filepath=os.path.join(MODELS, 'light', name + '.glb'), export_format='GLB', export_yup=True, export_animations=False,
                              export_vertex_color='MATERIAL', export_texcoords=False)
    print('LIGHT', name, before, '->', after)
