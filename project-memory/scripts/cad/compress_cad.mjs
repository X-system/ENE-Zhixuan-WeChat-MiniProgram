import fs from 'node:fs';
import crypto from 'node:crypto';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {meshopt} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const [src,dst]=process.argv.slice(2);const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(src);
function stats(d){const r=d.getRoot();return {nodes:r.listNodes().length,meshes:r.listMeshes().length,materials:r.listMaterials().length,primitives:r.listMeshes().reduce((s,m)=>s+m.listPrimitives().length,0),triangles:r.listMeshes().reduce((s,m)=>s+m.listPrimitives().reduce((t,p)=>t+(p.getIndices()?.getCount()||p.getAttribute('POSITION').getCount())/3,0),0),nodeNames:r.listNodes().map(n=>n.getName())};}
const before=stats(doc);console.log('COMPRESS_START',JSON.stringify({...before,nodeNames:undefined}));
await doc.transform(meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:16,quantizeNormal:16,quantizeTexcoord:16}));
await io.write(dst,doc);const after=stats(doc);if(JSON.stringify(before)!==JSON.stringify(after))throw new Error('Unexpected structure or triangle count change');
// Decode the saved file to verify the compressed mesh and hierarchy remain readable.
const decoded=await io.read(dst),decodedStats=stats(decoded);if(JSON.stringify(before)!==JSON.stringify(decodedStats))throw new Error('Saved compressed model failed structural readback');
const bytes=fs.readFileSync(dst);const report={source:src.split('/').pop(),output:dst.split('/').pop(),bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),before:{...before,nodeNames:undefined},after:{...after,nodeNames:undefined},allNodeNamesAndStructureCountsPreserved:true,triangleReduction:false,positionQuantizationBits:16,normalQuantizationBits:16,compression:'EXT_meshopt_compression;16bit_attribute_quantization;not_lossless',compressedFileDecodedReadback:true};fs.writeFileSync(dst+'.report.json',JSON.stringify(report,null,2));console.log('DONE',JSON.stringify(report));
