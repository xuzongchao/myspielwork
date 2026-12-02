import { _decorator, BufferAsset, Component, director, ImageAsset, Input, input, KeyCode, Node, RenderTexture, Sprite, SpriteFrame, sys, Texture2D, UITransform, Vec3, view, Widget } from 'cc';

const { ccclass, property } = _decorator;

@ccclass('WindowMatch')
export class WindowMatch extends Component {

    @property(UITransform)
    bigView: UITransform = null;

    @property(Widget)
    bottomView: Widget = null;
    @property(Widget)
    topView: Widget = null;
    @property(Widget)
    sandView: Widget = null;

    @property(Node)
    propsView: Node = null;

    @property(Node)
    topBtnView: Node = null;

    onLoad() {
        let windowWidth = view.getVisibleSizeInPixel().width;
        let windowHeight = view.getVisibleSizeInPixel().height;

        let ratio = windowWidth / windowHeight;

        if(ratio > 0.64) {
            //ipad
            this.bottomView.top = 0.80;
            this.topView.bottom = 0.83;

            this.sandView.top = 1 - this.topView.bottom;
            this.sandView.bottom = 1 - this.bottomView.top;

            this.propsView.scale = new Vec3(0.7, 0.7, 1);
            this.topBtnView.scale = new Vec3(0.7, 0.7, 1);

        } else {
            //phone
            this.bottomView.top = 0.731;
            this.topView.top = 0.79;

            this.sandView.top = 1 - this.topView.bottom;
            this.sandView.bottom = 1 - this.bottomView.top;
            this.propsView.scale = new Vec3(1, 1, 1);
            this.topBtnView.scale = new Vec3(1, 1, 1);
        }

        // console.log("width:", view.getVisibleSizeInPixel().width, "height:", view.getVisibleSizeInPixel().height);
        // console.log("可见原点X:", view.getDevicePixelRatio());
        // console.log("设备像素比:", window.devicePixelRatio);



    }
    async start() {


    }
    update(deltaTime: number) {

    }


}


