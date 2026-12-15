/**
 * Original placeholder companion. The species design is a peacock, drawn later by a designer.
 * This file is an egg with movement and crack animations. It is not a marketplace asset.
 */
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { FieldType, PropertyFieldType, hex, PropertyKey, RiveFile } from "@stevysmith/rive-generator";

// Linear animations name themselves with key 55, not the component name key.
// State-machine inputs and layers use key 138. The stock generator does not set these.
PropertyFieldType[55] = FieldType.String;
PropertyFieldType[138] = FieldType.String;
PropertyFieldType[149] = FieldType.VarUint;

const riv = new RiveFile();
const artboard = riv.addArtboard({ name: "Companion", width: 280, height: 280 });

const egg = riv.addNode(artboard, { name: "Egg", x: 140, y: 140 });
const shell = riv.addShape(egg, { name: "Shell" });
riv.addEllipse(shell, { width: 104, height: 136 });
riv.addSolidColor(riv.addFill(shell), hex("#F7F1E4"));
riv.addSolidColor(riv.addStroke(shell, { thickness: 6 }), hex("#E8C872"));

function crack(name, x, y) {
  const mark = riv.addShape(egg, { name, x, y });
  riv.addEllipse(mark, { width: 34, height: 12 });
  riv.addSolidColor(riv.addFill(mark), name === "Crack3" ? hex("#C47A12") : hex("#0B1F3A"));
  return mark;
}

const cracks = [
  crack("Crack1", 16, -24),
  crack("Crack2", -8, 6),
  crack("Crack3", 18, 28),
];

function wiggle(name, degrees) {
  const anim = riv.addObject(31, [
    { key: 55, value: name },
    { key: PropertyKey.fps, value: 60 },
    { key: PropertyKey.duration, value: 48 },
    { key: PropertyKey.speed, value: 1 },
    { key: PropertyKey.loopValue, value: 2 },
  ], artboard);
  const rot = riv.addKeyedProperty(riv.addKeyedObject(anim, egg), PropertyKey.rotation);
  const rad = (degrees * Math.PI) / 180;
  riv.addKeyFrameDouble(rot, { frame: 0, value: -rad, interpolation: "cubic" });
  riv.addKeyFrameDouble(rot, { frame: 24, value: rad, interpolation: "cubic" });
  riv.addKeyFrameDouble(rot, { frame: 48, value: -rad, interpolation: "cubic" });
  return anim;
}

const animIds = new Map();
function remember(name, id) {
  animIds.set(name, id);
  return id;
}
remember("idle", wiggle("idle", 0));
remember("move-1", wiggle("move-1", 4));
remember("move-2", wiggle("move-2", 8));
remember("move-3", wiggle("move-3", 12));
remember("move-4", wiggle("move-4", 16));

for (let count = 1; count <= 3; count += 1) {
  const anim = remember(`crack-${count}`, wiggle(`crack-${count}`, 8 + count * 6));
  cracks.slice(0, count).forEach((node, index) => {
    const prop = riv.addKeyedProperty(riv.addKeyedObject(anim, node), PropertyKey.x);
    riv.addKeyFrameDouble(prop, { frame: 0, value: 118 + index * 16, interpolation: "hold" });
  });
}

const machine = riv.addObject(53, [{ key: 55, value: "Companion" }], artboard);
riv.addObject(56, [{ key: 138, value: "movement" }, { key: 140, value: 0 }], machine);
riv.addObject(56, [{ key: 138, value: "cracks" }, { key: 140, value: 0 }], machine);
const layer = riv.addObject(57, [{ key: 138, value: "Layer" }], machine);
riv.addObject(63, [], layer);
for (const [name, id] of animIds) {
  riv.addObject(61, [{ key: 149, value: id }], layer);
  void name;
}
riv.objects[artboard].properties.push({ key: PropertyKey.defaultStateMachineId, value: machine });

const out = resolve(dirname(fileURLToPath(import.meta.url)), "../src/sage/companion.riv");
writeFileSync(out, riv.export());
console.log("wrote", out);
