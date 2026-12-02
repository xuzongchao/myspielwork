import { gfx, Material, Sprite, SpriteFrame, sys, Texture2D, Vec3 } from "cc";
import { IUniformBuffer, MyFBO, QuardRenderer, TargetType } from "./fluidNew/QuardRenderer";
import { Universe } from "../sand/crate/pkg/sandtable";

export class MS {

    private width: number = 0;
    private height: number = 0;
    private sandFbo: MyFBO = null;
    private dataTexture: Texture2D = null;
    private sandMaterial: Material = null;
    private uniformBuffer: IUniformBuffer = null;
    private qr: QuardRenderer = null;
    private tick: number = 0;
    private sandSprite: Sprite = null;

    public init(width: number, height: number, sandMaterial: Material, sandSprite: Sprite) {
        this.width = width;
        this.height = height;
        this.sandMaterial = sandMaterial;
        this.sandSprite = sandSprite;

        if (sys.platform === sys.Platform.ANDROID) {
            this.sandFbo = new MyFBO(width, height, TargetType.rt, 1, gfx.Format.RGBA8);
            this.sandSprite.node.setScale(new Vec3(-1, -1, 1));
        } else {
            this.sandFbo = new MyFBO(width, height, TargetType.tex, 1);
        }
        this.dataTexture = new Texture2D();
        this.dataTexture.reset({
            width: this.width,
            height: this.height,
            // format: Texture2D.PixelFormat.RGBA32F,
        });
        this.dataTexture.setFilters(
            Texture2D.Filter.NEAREST,
            Texture2D.Filter.NEAREST,
        );

        this.qr = new QuardRenderer();
        this.qr.createQuard();
        this.uniformBuffer = this.qr.newUniformBuffer(6);

        let sf = new SpriteFrame();
        sf.texture = this.sandFbo.texForCocos;
        // sf.texture = this.dataTexture;
        this.sandSprite.spriteFrame = sf;
    }

    public render(calls: Uint8Array, universe: Universe) {
        if (sys.platform === sys.Platform.ANDROID || sys.platform === sys.Platform.IOS) {
            const region0 = new gfx.BufferTextureCopy();
            region0.texOffset.x = 0;
            region0.texOffset.y = 0;
            region0.texExtent.width = this.dataTexture.width;
            region0.texExtent.height = this.dataTexture.height;
            gfx.deviceManager.gfxDevice.copyBuffersToTexture([calls], this.dataTexture.getGFXTexture(), [region0]);
        }else{
            this.dataTexture.uploadData(calls);
        }

        this.qr.setTarget(this.sandFbo);

        this.qr.beginRender();
        this.qr.setMaterialPass(this.sandMaterial, 0);
        this.uniformBuffer.set([this.tick++, 0.1, this.width, this.height, 0]);
        this.qr.setUniformBlockPre("t", this.uniformBuffer);
        this.qr.setUniformTextureGFXNoSampler("data", this.dataTexture.getGFXTexture());
        this.qr.updateUniform();
        this.qr.endRender();
    }
}