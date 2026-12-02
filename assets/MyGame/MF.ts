//多pass流体渲染库
import { _decorator, Camera, Component, director, EventKeyboard, EventTouch, gfx, Input, input, KeyCode, Material, Node, Rect, renderer, rendering, RenderTexture, Root, Sprite, SpriteFrame, sys, Texture2D, UITransform } from 'cc';
import { Universe } from '../sand/crate/pkg/sandtable';
import { IUniformBuffer, MyDoubleFBO, MyFBO, QuardRenderer, TargetType } from './fluidNew/QuardRenderer';
import { GameStart } from './GameStart';
const { ccclass, property } = _decorator;

class pointerPrototype {
    id = -1;
    x = 0;
    y = 0;
    dx = 0;
    dy = 0;
    down = false;
    moved = false;
    color = [30, 300, 30];
}

interface FBOs {
    velocity: MyDoubleFBO;
    density: MyDoubleFBO;
    divergence: MyFBO;
    curl: MyFBO;
    pressure: MyDoubleFBO;
    burns: Texture2D;
    cells: Texture2D;
    velocityOut: MyFBO;
    display: MyFBO;
    copy2rt: MyFBO,
}

export interface Mats {
    advection: Material,
    curl: Material,
    vorticity: Material,
    divergence: Material,
    pressure: Material,
    velocityOut: Material,
    clear: Material,
    splat: Material,
    display: Material,
    gradientSubtract: Material,
    copy2rt: Material,
}

@ccclass('MF')
export class MF {
    config = {
        TEXTURE_DOWNSAMPLE: 0,
        DENSITY_DISSIPATION: 0.98,
        VELOCITY_DISSIPATION: 0.99,
        PRESSURE_DISSIPATION: 0.8,
        PRESSURE_ITERATIONS: 25,
        CURL: 15,
        SPLAT_RADIUS: 0.2,
    }

    programs: Mats = {
        advection: null,
        curl: null,
        vorticity: null,
        divergence: null,
        pressure: null,
        velocityOut: null,
        clear: null,
        splat: null,
        display: null,
        gradientSubtract: null,
        copy2rt: null,
    }

    private fbos: FBOs = {
        velocity: null,
        density: null,
        divergence: null,
        curl: null,
        pressure: null,
        burns: null,
        cells: null,
        velocityOut: null,
        display: null,
        copy2rt: null,
    }



    private mySprite: Sprite = null;
    private width: number = 0;
    private height: number = 0;

    private lastTime = Date.now();
    private qr: QuardRenderer = null;


    private vertUniformBuffer: IUniformBuffer = null!;
    private commandUniformBuffer: IUniformBuffer = null!;

    private fluidColor = [1, 1, 0.8];

    private pointers: pointerPrototype[] = [];
    private splatStack = [];

    private get sandViewWidth(): number {
        return this.sandViewWidthReal * this.sandView.getScale().x;
    }
    private get sandViewHeight(): number {
        return this.sandViewHeightReal * this.sandView.getScale().y;
    }

    private sandViewWidthReal = 0;
    private sandViewHeightReal = 0;

    private sandView: Node = null;

    private scale = 1.0;

    constructor(sprite: Sprite, realWidth: number, realHeight: number, sandView: Node, scale: number) {

        this.scale = scale;
        let width = Math.floor(realWidth * scale);
        let height = Math.floor(realHeight * scale);
        let transform = sandView.getComponent(UITransform);
        // this.sandViewWidth = transform.width;
        // this.sandViewHeight = transform.height;
        this.sandView = sandView;
        this.sandViewWidthReal = transform.width;
        this.sandViewHeightReal = transform.height;

        this.mySprite = sprite;
        this.width = width;
        this.height = height;



        // if (sys.platform === sys.Platform.ANDROID || sys.platform === sys.Platform.IOS || sys.platform === sys.Platform.DESKTOP_BROWSER) {
        if(false){
            this.fbos.velocity = new MyDoubleFBO(width, height, TargetType.rt, 2, gfx.Format.RG16F, "veoo");
            this.fbos.density = new MyDoubleFBO(width, height, TargetType.rt, 2, gfx.Format.RGBA8);
            this.fbos.divergence = new MyFBO(width, height, TargetType.rt, 1, gfx.Format.RG16F);
            this.fbos.curl = new MyFBO(width, height, TargetType.rt, 1, gfx.Format.RG16F);
            this.fbos.pressure = new MyDoubleFBO(width, height, TargetType.rt, 1, gfx.Format.RG16F);
            this.fbos.burns = new Texture2D();
            this.fbos.burns.reset({ width: realWidth, height: realHeight });
            this.fbos.cells = new Texture2D();
            this.fbos.cells.reset({ width: realWidth, height: realHeight });
            this.fbos.velocityOut = new MyFBO(width, height, TargetType.rt, 2, gfx.Format.RGBA8);
            this.fbos.display = new MyFBO(width, height, TargetType.rt, 2, gfx.Format.RGBA8);
            this.fbos.copy2rt = new MyFBO(width, height, TargetType.rt, 1, gfx.Format.RGBA8);
        } else {
            this.fbos.velocity = new MyDoubleFBO(width, height, TargetType.gfxTex, 2, 18);
            this.fbos.density = new MyDoubleFBO(width, height, TargetType.gfxTex, 2, 36);
            this.fbos.divergence = new MyFBO(width, height, TargetType.gfxTex, 1, 18);
            this.fbos.curl = new MyFBO(width, height, TargetType.gfxTex, 1, 18);
            this.fbos.pressure = new MyDoubleFBO(width, height, TargetType.gfxTex, 1, 18);
            this.fbos.burns = new Texture2D();
            this.fbos.burns.reset({ width: realWidth, height: realHeight });
            this.fbos.cells = new Texture2D();
            this.fbos.cells.reset({ width: realWidth, height: realHeight });
            this.fbos.velocityOut = new MyFBO(width, height, TargetType.gfxTex, 2, 36);
            this.fbos.display = new MyFBO(width, height, TargetType.tex, 2, 35);
            this.fbos.copy2rt = new MyFBO(width, height, TargetType.rt, 1, gfx.Format.RGBA8);
        }

        //这里要重置一下copy2rt的rendertexture的colorAttachment属性，否则在android上readPixels的时候会崩溃
        // let rt = this.fbos.copy2rt.texForCocos as RenderTexture;
        // const colorAttachment = new gfx.ColorAttachment(
        //     // gfx.Format.RGBA8,      // 颜色格式
        //     // gfx.SampleCount.X8,    // 采样数
        //     // gfx.LoadOp.CLEAR,      // 加载操作：清除
        //     // gfx.StoreOp.STORE,     // 存储操作：保存
        // );

        // colorAttachment.format = gfx.Format.RGBA32F;
        // colorAttachment.loadOp = gfx.LoadOp.DISCARD;
        // colorAttachment.storeOp = gfx.StoreOp.STORE;
        // rt.reset({ width, height, passInfo: new gfx.RenderPassInfo([colorAttachment]) })

    }

    init(programs: Mats) {
        let qr = new QuardRenderer();
        // qr.createQuard();

        if (sys.platform === sys.Platform.ANDROID || sys.platform === sys.Platform.IOS || sys.platform === sys.Platform.DESKTOP_BROWSER) {
            qr.createQuardRevert();
        } else {
            qr.createQuard();
        }

        this.vertUniformBuffer = qr.newUniformBuffer(2);
        this.commandUniformBuffer = qr.newUniformBuffer(8);
        this.qr = qr;

        let sf = new SpriteFrame();
        // sf.texture = this.fbos.density.read().rt;
        // sf.texture = this.fbos.velocity.read().texForCocos;
        sf.texture = this.fbos.display.texForCocos;

        this.mySprite.spriteFrame = sf;

        this.programs = programs;

        input.on(Input.EventType.KEY_DOWN, (e: EventKeyboard) => {
            if (e.keyCode == KeyCode.KEY_C) {

            }
        }, this)

        return this.fbos.copy2rt.texForCocos as RenderTexture;
    }

    initEvent(node: Node) {
        let uitransform = node.getComponent(UITransform);
        let bbox = uitransform.getBoundingBoxToWorld();

        node.on(Input.EventType.TOUCH_START, (e: EventTouch) => {
            bbox = uitransform.getBoundingBoxToWorld();
            const touches = e.getTouches();
            for (let i = 0; i < touches.length; i++) {
                if (i >= this.pointers.length) this.pointers.push(new pointerPrototype());

                const cLeft = touches[i].getUILocationX() - bbox.x;
                const cTop = touches[i].getUILocationY() - bbox.y;

                this.pointers[i].id = touches[i].getID();
                this.pointers[i].x = cLeft;
                this.pointers[i].y = cTop;
                this.pointers[i].down = true;
                this.pointers[i].color = this.fluidColor;
            }
        }, node);

        node.on(Input.EventType.TOUCH_MOVE, (e: EventTouch) => {
            bbox = uitransform.getBoundingBoxToWorld();
            const touches = e.getTouches();
            for (let i = 0; i < touches.length; i++) {
                let pointer = this.pointers[i];
                pointer.moved = pointer.down;

                const cLeft = touches[i].getUILocationX() - bbox.x;
                const cTop = touches[i].getUILocationY() - bbox.y;

                pointer.dx = (cLeft - pointer.x) * 10.0;
                pointer.dy = (cTop - pointer.y) * 10.0;
                pointer.x = cLeft;
                pointer.y = cTop;

                // console.log("x: " + pointer.x + " y: " + pointer.y, "dx: " + pointer.dx + " dy: " + pointer.dy);
            }
        }, node);

        node.on(Input.EventType.TOUCH_END, (e: EventTouch) => {
            const touches = e.getTouches();
            for (let i = 0; i < touches.length; i++) {
                for (let j = 0; j < this.pointers.length; j++) {
                    if (touches[i].getID() == this.pointers[j].id) {
                        this.pointers[j].down = false;
                    }
                }
            }
        }, node);
    }

    // renderSplat(){
    //     for (let i = 0; i < this.pointers.length; i++) {
    //         const pointer = this.pointers[i];
    //         if (pointer.moved && GameStart.selectedElement < 0) {
    //             this.splat(pointer.x, pointer.y, pointer.dx, pointer.dy, pointer.color);
    //             pointer.moved = false;
    //         }
    //     }
    // }

    updateSplatTest() {
        if (this.splatStack.length > 0) {
            this.multipleSplats(this.splatStack);
        }

        for (let i = 0; i < this.pointers.length; i++) {
            const pointer = this.pointers[i];
            if (pointer.moved && GameStart.selectedElement < 0) {
                this.splat(pointer.x, pointer.y, pointer.dx, pointer.dy, pointer.color);
                pointer.moved = false;
            }
        }
    }

    splat(x, y, dx, dy, color: number[]) {
        console.log("渲染splat x: " + x + " y: " + y + " dx: " + dx + " dy: " + dy);

        y = this.sandViewHeight - y;
        // dx *= -1;
        dy *= -1;
        this.qr.setTarget(this.fbos.velocity.write());
        this.qr.beginRender();
        this.qr.setMaterialPass(this.programs.splat, 0);
        this.qr.setUniformTextureGFXNoSampler("uTarget", this.fbos.velocity.read().gfxContent);
        this.vertUniformBuffer.set([1.0 / this.width, 1.0 / this.height]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.commandUniformBuffer.set([dx, dy, 1.0, 0.0, x / this.sandViewWidth, y / this.sandViewHeight, this.width / this.height, (GameStart.penSize + 1) / 600 * this.config.SPLAT_RADIUS]);
        this.qr.setUniformBlockPre("color", this.commandUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();
        this.fbos.velocity.swap();

        this.qr.setTarget(this.fbos.density.write());
        this.qr.beginRender();
        this.qr.setMaterialPass(this.programs.splat, 0);
        this.qr.setUniformTextureGFXNoSampler("uTarget", this.fbos.density.read().gfxContent);
        this.vertUniformBuffer.set([1.0 / this.width, 1.0 / this.height]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.commandUniformBuffer.set([color[0], color[1], color[2], 0.0, x / this.sandViewWidth, y / this.sandViewHeight, this.width / this.height, (GameStart.penSize + 1) / 600 * this.config.SPLAT_RADIUS]);
        this.qr.setUniformBlockPre("color", this.commandUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();
        this.fbos.density.swap();
    }

    multipleSplats(amount) {
        for (let i = 0; i < amount; i++) {
            const color = this.fluidColor;
            const x = this.width * Math.random();
            const y = this.height * Math.random();
            const dx = 1000 * (Math.random() - 0.5);
            const dy = 1000 * (Math.random() - 0.5);
            this.splat(x, y, dx, dy, color);
        }
    }

    reset() {
        this.qr.setTarget(this.fbos.density.write());
        this.qr.beginRender();
        this.qr.setMaterialPass(this.programs.clear, 0);
        this.qr.setUniformTextureGFXNoSampler("uWind", this.fbos.burns.getGFXTexture());
        this.qr.setUniformTextureGFXNoSampler("uTexture", this.fbos.density.read().gfxContent);
        this.vertUniformBuffer.set([1.0 / this.width, 1.0 / this.height]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.commandUniformBuffer.set([0]);
        this.qr.setUniformBlockPre("value", this.commandUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();
        this.fbos.density.swap();

        this.qr.setTarget(this.fbos.pressure.write());
        this.qr.beginRender();
        this.qr.setMaterialPass(this.programs.clear, 0);
        this.qr.setUniformTextureGFXNoSampler("uWind", this.fbos.burns.getGFXTexture());
        this.qr.setUniformTextureGFXNoSampler("uTexture", this.fbos.pressure.read().gfxContent);
        this.vertUniformBuffer.set([1.0 / this.width, 1.0 / this.height]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.commandUniformBuffer.set([0]);
        this.qr.setUniformBlockPre("value", this.commandUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();
        this.fbos.pressure.swap();

        this.qr.setTarget(this.fbos.velocity.write());
        this.qr.beginRender();
        this.qr.setMaterialPass(this.programs.clear, 0);
        this.qr.setUniformTextureGFXNoSampler("uWind", this.fbos.burns.getGFXTexture());
        this.qr.setUniformTextureGFXNoSampler("uTexture", this.fbos.velocity.read().gfxContent);
        this.vertUniformBuffer.set([1.0 / this.width, 1.0 / this.height]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.commandUniformBuffer.set([0]);
        this.qr.setUniformBlockPre("value", this.commandUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();
        this.fbos.velocity.swap();
    }



    render(winds: Uint8Array, burnsData: Uint8Array, cellsData: Uint8Array) {
        const dt = Math.min((Date.now() - this.lastTime) / 1000, 0.016);
        this.lastTime = Date.now();

        if (this.splatStack.length > 0) {
            this.multipleSplats(this.splatStack);
        }

        //1----------------
        this.qr.setTarget(this.fbos.velocity.write());
        this.qr.beginRender();
        this.qr.setMaterialPass(this.programs.advection, 0);
        this.qr.setUniformTextureGFXNoSampler("uVelocity", this.fbos.velocity.read().gfxContent);
        this.qr.setUniformTextureGFXNoSampler("uSource", this.fbos.velocity.read().gfxContent);
        this.vertUniformBuffer.set([1.0 / this.width, 1.0 / this.height]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.commandUniformBuffer.set([dt, this.config.VELOCITY_DISSIPATION]);
        this.qr.setUniformBlockPre("dt", this.commandUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();
        this.fbos.velocity.swap();
        //2----------------
        this.fbos.burns.uploadData(burnsData);
        this.fbos.cells.uploadData(cellsData);

        this.qr.setTarget(this.fbos.density.write());
        this.qr.beginRender();
        this.qr.setMaterialPass(this.programs.advection, 0);
        this.qr.setUniformTextureGFXNoSampler("uWind", this.fbos.burns.getGFXTexture());
        this.qr.setUniformTextureGFXNoSampler("uVelocity", this.fbos.velocity.read().gfxContent);
        this.qr.setUniformTextureGFXNoSampler("uSource", this.fbos.density.read().gfxContent);
        this.vertUniformBuffer.set([1.0 / this.width, 1.0 / this.height]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.commandUniformBuffer.set([dt, this.config.DENSITY_DISSIPATION]);
        this.qr.setUniformBlockPre("dt", this.commandUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();
        this.fbos.density.swap();

        for (let i = 0; i < this.pointers.length; i++) {
            const pointer = this.pointers[i];
            if (pointer.moved && GameStart.selectedElement < 0) {
                this.splat(pointer.x, pointer.y, pointer.dx, pointer.dy, pointer.color);
                pointer.moved = false;
            }
        }

        this.qr.setTarget(this.fbos.curl);
        this.qr.beginRender();
        this.qr.setMaterialPass(this.programs.curl, 0);
        this.qr.setUniformTextureGFXNoSampler("uVelocity", this.fbos.velocity.read().gfxContent);
        this.vertUniformBuffer.set([1.0 / this.width, 1.0 / this.height]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();

        this.qr.setTarget(this.fbos.velocity.write());
        this.qr.beginRender();
        this.qr.setMaterialPass(this.programs.vorticity, 0);
        this.qr.setUniformTextureGFXNoSampler("uVelocity", this.fbos.velocity.read().gfxContent);
        this.qr.setUniformTextureGFXNoSampler("uCurl", this.fbos.curl.gfxContent);
        this.vertUniformBuffer.set([1.0 / this.width, 1.0 / this.height]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.commandUniformBuffer.set([this.config.CURL, dt]);
        this.qr.setUniformBlockPre("curl", this.commandUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();
        this.fbos.velocity.swap();


        this.qr.setTarget(this.fbos.divergence);
        this.qr.beginRender();
        this.qr.setMaterialPass(this.programs.divergence, 0);
        this.vertUniformBuffer.set([1.0 / this.width, 1.0 / this.height]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.qr.setUniformTextureGFXNoSampler("uVelocity", this.fbos.velocity.read().gfxContent);
        this.qr.updateUniform();
        this.qr.endRender();

        this.qr.setTarget(this.fbos.pressure.write());
        this.qr.beginRender();
        this.qr.setMaterialPass(this.programs.clear, 0);
        this.qr.setUniformTextureGFXNoSampler("uWind", this.fbos.burns.getGFXTexture());
        this.qr.setUniformTextureGFXNoSampler("uTexture", this.fbos.pressure.read().gfxContent);
        this.vertUniformBuffer.set([1.0 / this.width, 1.0 / this.height]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.commandUniformBuffer.set([this.config.PRESSURE_DISSIPATION]);
        this.qr.setUniformBlockPre("value", this.commandUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();
        this.fbos.pressure.swap();
        for (let i = 0; i < this.config.PRESSURE_ITERATIONS; i++) {
            this.qr.setTarget(this.fbos.pressure.write());
            this.qr.beginRender();
            this.qr.setMaterialPass(this.programs.pressure, 0);
            this.qr.setUniformTextureGFXNoSampler("uDivergence", this.fbos.divergence.gfxContent);
            this.qr.setUniformTextureGFXNoSampler("uPressure", this.fbos.pressure.read().gfxContent);
            this.vertUniformBuffer.set([1.0 / this.width, 1.0 / this.height]);
            this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
            this.qr.updateUniform();
            this.qr.endRender();
            this.fbos.pressure.swap();
        }

        this.qr.setTarget(this.fbos.velocityOut);
        this.qr.beginRender();
        this.qr.setMaterialPass(this.programs.velocityOut, 0);
        this.qr.setUniformTextureGFXNoSampler("uTexture", this.fbos.velocity.read().gfxContent);
        this.qr.setUniformTextureGFXNoSampler("uPressure", this.fbos.pressure.read().gfxContent);
        this.vertUniformBuffer.set([1.0 / this.width, 1.0 / this.height]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();

        this.qr.setTarget(this.fbos.copy2rt);
        this.qr.beginRender();
        this.qr.setMaterialPass(this.programs.copy2rt, 0);
        this.qr.setUniformTextureGFXNoSampler("uTexture", this.fbos.velocityOut.gfxContent);
        this.vertUniformBuffer.set([1.0 / this.sandViewWidth, 1.0 / this.sandViewHeight]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();

        this.qr.setTarget(this.fbos.velocity.write());
        this.qr.beginRender();
        this.qr.setMaterialPass(this.programs.gradientSubtract, 0);
        this.qr.setUniformTextureGFXNoSampler("uWind", this.fbos.burns.getGFXTexture());
        this.qr.setUniformTextureGFXNoSampler("uPressure", this.fbos.pressure.read().gfxContent);
        this.qr.setUniformTextureGFXNoSampler("uVelocity", this.fbos.velocity.read().gfxContent);
        this.qr.setUniformTextureGFXNoSampler("uCells", this.fbos.cells.getGFXTexture());
        this.vertUniformBuffer.set([1.0 / this.width, 1.0 / this.height]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();
        this.fbos.velocity.swap();


        this.qr.setTarget(this.fbos.display);
        this.qr.beginRender();
        this.qr.setMaterialPass(this.programs.display, 0);
        this.qr.setUniformTextureGFXNoSampler("uTexture", this.fbos.density.read().gfxContent);
        this.vertUniformBuffer.set([1.0 / this.width, 1.0 / this.height]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();
    }
}

