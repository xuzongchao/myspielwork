import { Camera, gfx, Material, pipeline, PipelineStateManager, renderer, RenderTexture, sys, Texture2D } from "cc";

export enum TargetType {
    rt = 0,
    tex = 1,
    gfxTex = 2,
}
export interface IUniformBuffer {
    uniformBuffer: gfx.Buffer;
    uniformArray: Float32Array;
    update();
    set(data: ArrayLike<number>);
}

export class QuardRenderer {
    assembler: gfx.InputAssembler = null!;
    device: gfx.Device = null!;
    commandBuffer: gfx.CommandBuffer;
    material: Material = null!;
    uniformBuffer: gfx.Buffer = null!;
    uniformArray: Float32Array = null!;
    pass: renderer.Pass = null!;
    renderArea: gfx.Rect = null!;
    viewport: gfx.Viewport = null!;
    scissor: gfx.Rect = null!;
    target: MyFBO = null!;


    private renderPass: gfx.RenderPass = null!;

    constructor() {
        this.device = gfx.deviceManager.gfxDevice;
    }

    //1创建顶点数据
    public createQuard() {
        const quadInfo = new QuadInfo(gfx.deviceManager.gfxDevice);
        quadInfo.fillQuadData();
        this.assembler = this.device.createInputAssembler(quadInfo);
    }

    public createQuardRevert() {
        const quadInfo = new QuadInfo(gfx.deviceManager.gfxDevice);
        quadInfo.fillQuadDataRevert();
        this.assembler = this.device.createInputAssembler(quadInfo);
    }


    public setTarget(target: MyFBO) {
        this.target = target;
    }



    //创建uniformBuffer
    public createUnformBuffer(length: number) {
        //创建传递Uniform用的buffer
        const f32Bytes = Float32Array.BYTES_PER_ELEMENT;
        this.uniformBuffer = this.device.createBuffer(new gfx.BufferInfo(
            gfx.BufferUsageBit.UNIFORM | gfx.BufferUsageBit.TRANSFER_DST,
            gfx.MemoryUsageBit.HOST | gfx.MemoryUsageBit.DEVICE,
            f32Bytes * length,  // vec4
            f32Bytes * length
        ));
        this.uniformArray = new Float32Array(length);

        this.uniformBuffer.update(this.uniformArray.buffer);
    }

    public newUniformBuffer(length: number) {
        //创建传递Uniform用的buffer
        const f32Bytes = Float32Array.BYTES_PER_ELEMENT;
        let uniformBuffer = this.device.createBuffer(new gfx.BufferInfo(
            gfx.BufferUsageBit.UNIFORM | gfx.BufferUsageBit.TRANSFER_DST,
            gfx.MemoryUsageBit.HOST | gfx.MemoryUsageBit.DEVICE,
            f32Bytes * length,  // vec4
            f32Bytes * length
        ));
        let uniformArray = new Float32Array(length);
        return new class implements IUniformBuffer {
            uniformBuffer = uniformBuffer;
            uniformArray = uniformArray;
            update = () => {
                uniformBuffer.update(uniformArray.buffer);
            };
            set = (data: Float32Array) => {
                uniformArray.set(data);
            };
        };
    }

    public setUniformBlockPre(name: string, buffer: IUniformBuffer) {
        buffer.update();
        this.pass.descriptorSet.bindBuffer(this.pass.getBinding(name), buffer.uniformBuffer);
    }

    //3
    //开始记录渲染命令
    public beginRender() {
        //这句不知道是干什么,注释掉也没事，先带着吧
        // this.device.acquire([this.targetRt.window.swapchain]);

        this.commandBuffer = gfx.deviceManager.gfxDevice.commandBuffer;

        const renderArea = new gfx.Rect(0, 0, this.target.width, this.target.height);

        // 设置视口和裁剪区域
        const viewport = new gfx.Viewport(renderArea.x, renderArea.y, renderArea.width, renderArea.height, 0, 0);
        const scissor = new gfx.Rect(renderArea.x, renderArea.y, renderArea.width, renderArea.height);


        const colorAttachment = new gfx.ColorAttachment();
        colorAttachment.format = gfx.Format.RGBA8;
        colorAttachment.loadOp = gfx.LoadOp.DISCARD;
        colorAttachment.storeOp = gfx.StoreOp.STORE;
        this.commandBuffer.beginRenderPass(this.target.renderPass, this.target.frameBuffer, renderArea, [new gfx.Color(0.0, 0.0, 0, 0)], 0, 0);
        // // 设置视口和裁剪
        this.commandBuffer.setViewport(viewport);
        this.commandBuffer.setScissor(scissor);
    }



    //设置材质pass
    public setMaterialPass(material: Material, passIndex: number) {
        this.material = material;
        const pass = material.passes[passIndex];
        this.pass = pass;
        const shader = pass.getShaderVariant();
        const pso = PipelineStateManager.getOrCreatePipelineState(gfx.deviceManager.gfxDevice, pass, shader, this.target.renderPass, this.assembler);
        this.commandBuffer.bindPipelineState(pso);
        this.commandBuffer.bindDescriptorSet(pipeline.SetIndex.MATERIAL, pass.descriptorSet);
    }

    //设置uniformBlock
    public setUniformBlock(name: string, array: Float32Array, index: number = 0) {
        this.uniformArray.set(array);
        this.uniformBuffer.update(this.uniformArray.buffer);
        this.pass.descriptorSet.bindBuffer(this.pass.getBinding(name), this.uniformBuffer, index);
    }

    //设置uniformTexture
    public setUniformTexture(name: string, texture: Texture2D) {
        let pass = this.pass;
        pass.descriptorSet.bindTexture(pass.getBinding(name), texture.getGFXTexture());
        pass.descriptorSet.bindSampler(pass.getBinding(name), texture.getGFXSampler());
    }

    public setUniformTextureGFX(name: string, texture: gfx.Texture, sampler: gfx.Sampler) {
        let pass = this.pass;
        pass.descriptorSet.bindTexture(pass.getBinding(name), texture);
        pass.descriptorSet.bindSampler(pass.getBinding(name), sampler);
    }

    public setUniformTextureGFXNoSampler(name: string, texture: gfx.Texture) {
        let pass = this.pass;
        pass.descriptorSet.bindTexture(pass.getBinding(name), texture);
    }

    public updateUniform() {
        this.pass.descriptorSet.update();
    }

    //结束/提交渲染命令
    public endRender() {
        this.commandBuffer.bindInputAssembler(this.assembler);
        this.commandBuffer.draw(this.assembler);

        // 结束渲染通道
        this.commandBuffer.endRenderPass();

        // // 提交命令
        this.commandBuffer.end();
    }

    public beginDrawCall() {
        this.commandBuffer = gfx.deviceManager.gfxDevice.commandBuffer;

        this.commandBuffer.begin();

    }
    public beginPass() {
        let width = this.target.width;
        let height = this.target.height;

        const renderArea = new gfx.Rect(0, 0, width, height);
        this.renderArea = renderArea;
        // 设置视口和裁剪区域
        const viewport = new gfx.Viewport(renderArea.x, renderArea.y, renderArea.width, renderArea.height, 0, 0);
        const scissor = new gfx.Rect(renderArea.x, renderArea.y, renderArea.width, renderArea.height);
        this.viewport = viewport;
        this.scissor = scissor;

        const colorAttachment = new gfx.ColorAttachment();
        colorAttachment.format = gfx.Format.RGBA8;
        colorAttachment.loadOp = gfx.LoadOp.DISCARD;
        colorAttachment.storeOp = gfx.StoreOp.STORE;

        this.commandBuffer.beginRenderPass(this.target.renderPass, this.target.frameBuffer, this.renderArea, [new gfx.Color(1.0, 0.0, 0, 0)], 0, 0);

        this.commandBuffer.setViewport(this.viewport);
        this.commandBuffer.setScissor(this.scissor);
    }

    public endPass() {
        this.commandBuffer.bindInputAssembler(this.assembler);

        this.commandBuffer.draw(this.assembler);
        // 结束渲染通道
        this.commandBuffer.endRenderPass();
    }
    public endDrawCall() {
        // // 提交命令
        this.commandBuffer.end();
    }

    public createDoubleFbo(width: number, height: number, filter: number = 2, format: number = 36) {
        return new MyDoubleFBO(width, height, filter, format);
    }

    public createFbo(width: number, height: number, filter: number = 2, format: number = 36) {
        return new MyFBO(width, height, filter, format);
    }
}

class QuadInfo extends gfx.InputAssemblerInfo {
    constructor(device: gfx.Device) {
        const attributes = new Array<gfx.Attribute>(2);
        attributes[0] = new gfx.Attribute('a_position', gfx.Format.RG32F);
        attributes[1] = new gfx.Attribute('a_texCoord', gfx.Format.RG32F);

        const vbStride = Float32Array.BYTES_PER_ELEMENT * 4;
        const vbSize = vbStride * 4;
        const vbo = device.createBuffer(new gfx.BufferInfo(
            gfx.BufferUsageBit.VERTEX | gfx.BufferUsageBit.TRANSFER_DST,
            gfx.MemoryUsageBit.HOST | gfx.MemoryUsageBit.DEVICE,
            vbSize,
            vbStride,
        ));

        const ibStride = Uint8Array.BYTES_PER_ELEMENT;
        const ibSize = ibStride * 6;
        const ibo = device.createBuffer(new gfx.BufferInfo(
            gfx.BufferUsageBit.INDEX | gfx.BufferUsageBit.TRANSFER_DST,
            gfx.MemoryUsageBit.HOST | gfx.MemoryUsageBit.DEVICE,
            ibSize,
            ibStride,
        ));

        super(attributes, [vbo], ibo);
    }

    fillQuadData(): void {
        const indices = new Uint8Array(6);
        indices[0] = 0; indices[1] = 1; indices[2] = 2;
        indices[3] = 1; indices[4] = 3; indices[5] = 2;
        this.indexBuffer.update(indices.buffer);

        const mem = new Float32Array(4 * 4);
        let n = 0;
        mem[n++] = -1.0; mem[n++] = -1.0; mem[n++] = 0.0; mem[n++] = 1.0;
        mem[n++] = 1.0; mem[n++] = -1.0; mem[n++] = 1.0; mem[n++] = 1.0;
        mem[n++] = -1.0; mem[n++] = 1.0; mem[n++] = 0.0; mem[n++] = 0.0;
        mem[n++] = 1.0; mem[n++] = 1.0; mem[n++] = 1.0; mem[n++] = 0.0;
        this.vertexBuffers[0].update(mem.buffer);
    }

    fillQuadDataRevert(): void {
        const indices = new Uint8Array(6);
        indices[0] = 0; indices[1] = 1; indices[2] = 2;
        indices[3] = 1; indices[4] = 3; indices[5] = 2;
        this.indexBuffer.update(indices.buffer);

        const mem = new Float32Array(4 * 4);
        let n = 0;
        // 核心修改：将所有V坐标取反（原0→1，原1→0）
        mem[n++] = -1.0; mem[n++] = -1.0; mem[n++] = 0.0; mem[n++] = 0.0; // 原V=1 → 改为0
        mem[n++] = 1.0; mem[n++] = -1.0; mem[n++] = 1.0; mem[n++] = 0.0; // 原V=1 → 改为0
        mem[n++] = -1.0; mem[n++] = 1.0; mem[n++] = 0.0; mem[n++] = 1.0; // 原V=0 → 改为1
        mem[n++] = 1.0; mem[n++] = 1.0; mem[n++] = 1.0; mem[n++] = 1.0; // 原V=0 → 改为1
        this.vertexBuffers[0].update(mem.buffer);
    }


}

export class MyFBO {
    private rt: RenderTexture = null!;
    private tex: Texture2D = null!;
    private gfxTex: gfx.Texture = null!;
    texType: TargetType = TargetType.tex;

    renderPass: gfx.RenderPass = null!;
    frameBuffer: gfx.Framebuffer = null!;

    width: number = 0;
    height: number = 0;

    getTexture() {
        switch (this.texType) {
            case TargetType.rt:
                return this.rt;
            case TargetType.tex:
                return this.tex;
            case TargetType.gfxTex:
                return this.gfxTex;
        }
    }

    get texForCocos() {
        switch (this.texType) {
            case TargetType.rt:
                return this.rt;
            case TargetType.tex:
                return this.tex;
            case TargetType.gfxTex:
                return null;
        }
    }

    get gfxContent() {
        switch (this.texType) {
            case TargetType.rt:
                return this.rt.getGFXTexture();
            case TargetType.tex:
                return this.tex.getGFXTexture();
            case TargetType.gfxTex:
                return this.gfxTex;
        }
    }

    get gfxSampler() {
        switch (this.texType) {
            case TargetType.rt:
                return this.rt.getGFXSampler();
            case TargetType.tex:
                return this.tex.getGFXSampler();
            case TargetType.gfxTex:
                return null;
        }
    }

    constructor(width: number, height: number, texTyp: TargetType = TargetType.tex, filter: number = 2, format: gfx.Format = 35, name = "ssss") {
        this.width = width;
        this.height = height;
        this.texType = texTyp;
        switch (texTyp) {
            case TargetType.rt:
                const ca = new gfx.ColorAttachment();
                //这里设置format在web平台是无效的，但是在原生平台是生效的 
                // ca.format = gfx.Format.RGBA32F;
                // ca.loadOp = gfx.LoadOp.DISCARD;
                // ca.storeOp = gfx.StoreOp.STORE;
                console.log("类型检查", name, format);
                if (sys.platform === sys.Platform.ANDROID || sys.platform === sys.Platform.IOS|| sys.platform === sys.Platform.DESKTOP_BROWSER) {
                    switch (format) {
                        case gfx.Format.RGBA8:
                            ca.format = gfx.Format.RGBA8;
                            break;
                        case gfx.Format.RGBA32F:
                            ca.format = gfx.Format.RGBA32F;
                            break;
                        case gfx.Format.RGBA16F:
                            ca.format = gfx.Format.RGBA16F;
                            break;
                        case gfx.Format.RG16F:
                            ca.format = gfx.Format.RG16F;
                            break;
                    }
                } else {
                    ca.format = format
                }

                ca.loadOp = gfx.LoadOp.CLEAR;
                ca.storeOp = gfx.StoreOp.STORE;
                ca.sampleCount = gfx.SampleCount.X1;
                ca.barrier = null;

                this.rt = new RenderTexture();
                this.rt.reset({ width, height, passInfo: new gfx.RenderPassInfo([ca]) });
                this.rt.setFilters(filter, filter);
                break;
            case TargetType.tex:
                this.tex = new Texture2D();
                this.tex.reset({ width, height, format: format as number });
                this.tex.setFilters(filter, filter);
                break;
            case TargetType.gfxTex:
                let info = new gfx.TextureInfo();
                info.width = width;
                info.height = height;
                info.format = format;
                this.gfxTex = gfx.deviceManager.gfxDevice.createTexture(info);
                break;
        }

        const colorAttachment = new gfx.ColorAttachment();
        colorAttachment.format = this.gfxContent.format;
        colorAttachment.loadOp = gfx.LoadOp.DISCARD;
        colorAttachment.storeOp = gfx.StoreOp.STORE;

        let renderPass: gfx.RenderPass;
        if (texTyp == TargetType.rt) {
            const ca = new gfx.ColorAttachment();
            ca.format = gfx.Format.RG32F;
            ca.loadOp = gfx.LoadOp.DISCARD;
            ca.storeOp = gfx.StoreOp.STORE;
            renderPass = gfx.deviceManager.gfxDevice.createRenderPass(new gfx.RenderPassInfo([ca]));
        } else {
            renderPass = gfx.deviceManager.gfxDevice.createRenderPass(new gfx.RenderPassInfo([colorAttachment]));
        }

        this.renderPass = renderPass;

        let frameBuffer = gfx.deviceManager.gfxDevice.createFramebuffer(new gfx.FramebufferInfo(renderPass, [this.gfxContent]));
        this.frameBuffer = frameBuffer;
    }
}

export class MyDoubleFBO {
    rt1: MyFBO = null;
    rt2: MyFBO = null;
    constructor(width: number, height: number, texTyp: TargetType = TargetType.tex, filter: number = 2, format: gfx.Format = 35, name = "vvvv") {
        this.rt1 = new MyFBO(width, height, texTyp, filter, format, name);
        this.rt2 = new MyFBO(width, height, texTyp, filter, format, name);
    }

    read() {
        return this.rt1;
    }

    write() {
        return this.rt2;
    }

    swap() {
        let temp = this.rt1;
        this.rt1 = this.rt2;
        this.rt2 = temp;
    }
}