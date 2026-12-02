import { _decorator, Component, director, gfx, Node, rendering, RenderPipeline } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('PipelineTest')
export class PipelineTest extends Component {


    start() {

        // let pipeline = rendering.createCustomPipeline();
        // let cc: rendering.ComputePassBuilder;
        // cc.addStorageBuffer()

        // gfx.deviceManager.gfxDevice.createCommandEncoder(cmb);
        // console.log("检查pipeline:", line);

        // let cmb = gfx.deviceManager.gfxDevice.commandBuffer;
        // gfx.computePassBuilder.addShaderPass(cmb, pipeline);
    }

    update(deltaTime: number) {
        
    }
}


