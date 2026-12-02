import { _decorator, Component, gfx, Input, input, KeyCode, Material, Node, RenderTexture, Sprite, SpriteFrame, Texture2D } from 'cc';
import { IUniformBuffer, MyDoubleFBO, MyFBO, QuardRenderer, TargetType } from './QuardRenderer';
const { ccclass, property } = _decorator;

@ccclass('QuandTest')
export class QuandTest extends Component {
    @property(Sprite)
    sprite: Sprite = null!;

    @property(Material)
    material: Material = null!;

    @property(Material)
    copyMat: Material = null;

    @property(Texture2D)
    texture: Texture2D = null!;

    qr: QuardRenderer = null!;

    myRt: MyFBO = null!;
    copyRt: MyFBO = null;

    private vertUniformBuffer: IUniformBuffer = null!;
    private commandUniformBuffer: IUniformBuffer = null!;


    start() {
        this.myRt = new MyFBO(512, 512, TargetType.rt, 2, gfx.Format.RGBA8);
        this.copyRt = new MyFBO(512, 512, TargetType.rt, 1, gfx.Format.RGBA8);


        let frame = new SpriteFrame();
        frame.texture = this.myRt.texForCocos;
        this.sprite.spriteFrame = frame;

        this.qr = new QuardRenderer();
        this.qr.createQuard();

        this.vertUniformBuffer = this.qr.newUniformBuffer(2);
        this.commandUniformBuffer = this.qr.newUniformBuffer(8);


        
        this.render();

    }

    render() {

        let offset_buffer: IUniformBuffer = this.qr.newUniformBuffer(2);
        let c2_buffer: IUniformBuffer = this.qr.newUniformBuffer(2);
        offset_buffer.set([0.0, 0.0]);
        // c2_buffer.uniformArray.set([0.0, 0.0]);
        c2_buffer.set([0.0, 0.0]);

        this.qr.setTarget(this.myRt);
        this.qr.beginRender();
        this.qr.setMaterialPass(this.copyMat, 0);
        this.qr.setUniformTextureGFXNoSampler("uTexture", this.texture.getGFXTexture());
        this.vertUniformBuffer.set([1.0 / 300, 1.0 / 300]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();

        this.qr.setTarget(this.copyRt);
        this.qr.beginRender();
        this.qr.setMaterialPass(this.copyMat, 0);
        this.qr.setUniformTextureGFXNoSampler("uTexture", this.myRt.gfxContent);
        // this.qr.setUniformTextureGFXNoSampler("uTexture", this.texture.getGFXTexture());
        this.vertUniformBuffer.set([1.0 / 300, 1.0 / 300]);
        this.qr.setUniformBlockPre("texelSize", this.vertUniformBuffer);
        this.qr.updateUniform();
        this.qr.endRender();


    }
}


