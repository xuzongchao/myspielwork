import { _decorator, Component, Graphics, Input, input, Node, RenderTexture, Sprite, SpriteFrame, Texture2D, UITransform, Vec3 } from 'cc';
import { Composite, Particle, VerletJS } from '../MyGame/verlet/verlet';
import { Vec2 } from '../MyGame/verlet/vec2';
import { Verlet_Player } from './verlet_objs/Verlet_Player';
import { CollisionCheck } from './verlet_objs/CollisionCheck';
import { GameStart } from '../MyGame/GameStart';
const { ccclass, property } = _decorator;

export interface VerletObject {
    particleCount: number;
    composite: Composite;
    update(dt: number): void;
    draw(): void;
}

@ccclass('verletTest')
export class verletTest extends Component {
    verletJs: VerletJS = null;

    @property(Graphics)
    graphics: Graphics = null;

    @property(Node)
    touchEventHandler: Node = null;

    inited: boolean = false;
    collisionCheck: CollisionCheck = null;

    verletObjects: VerletObject[] = [];

    maxParticles: number = 150;
    nowParticles: number = 0;

    start() {

    }

    addTouchEvent(viewWidth: number, viewHeight: number, logicWidth: number, logicHeight: number) {
        let uitransform = this.touchEventHandler.getComponent(UITransform);
        let bbox = uitransform.getBoundingBoxToWorld();
        this.touchEventHandler.on(Input.EventType.TOUCH_START, (e) => {
            
            if (GameStart.selectedElement < 100) {
                e.preventSwallow = true;
                return;
            } else {
                e.preventSwallow = false;
            }
            if (this.nowParticles >= this.maxParticles) {
                return;
            }
            let pos = e.getUILocation();
            pos = new Vec2(pos.x - bbox.x, pos.y - bbox.y);
            let position = pos;
            let xProp = position.x / viewWidth;
            let yProp = position.y / viewHeight;
            let x = Math.floor(xProp * logicWidth);
            let y = Math.floor(yProp * logicHeight);
            y = logicHeight - y - 1;

            if (GameStart.selectedElement == 100) {
                this.addPlayerToWorld(x, y);
            } else if (GameStart.selectedElement == 101) {
                this.addAIToWorld(x, y);
            }

        }, this);

        this.touchEventHandler.on(Input.EventType.TOUCH_END, (e) => {
            e.preventSwallow = true;
        }, this);

        this.touchEventHandler.on(Input.EventType.TOUCH_MOVE, (e) => {
            e.preventSwallow = true;
        }, this);
    }

    init(viewWidth: number, viewHeight: number, logicWidth: number, logicHeight: number, collisionCheck: CollisionCheck) {
        this.addTouchEvent(viewWidth, viewHeight, logicWidth, logicHeight);
        let scaleWidth = viewWidth / logicWidth;
        let scaleHeight = viewHeight / logicHeight;
        this.collisionCheck = collisionCheck;
        // scale = 1;
        this.node.scale = new Vec3(scaleWidth, -scaleHeight, 1);
        this.verletJs = new VerletJS(logicWidth, logicHeight);
        console.log("创建世界完成");
        this.verletJs.friction = 0.98;
        this.verletJs.gravity = new Vec2(0, 0.1);
        this.verletJs.groundFriction = 0.0;



        this.inited = true;
    }

    addPlayerToWorld(x: number, y: number) {
        let player = new Verlet_Player(this.graphics, this.collisionCheck, 0);
        let player_composite = player.create(this, new Vec2(x, y), 0.3, 4, 2, 2);
        this.verletJs.composites.push(player_composite);
        this.verletObjects.push(player);
        this.nowParticles += player.particleCount;
    }

    addAIToWorld(x: number, y: number) {
        let ai = new Verlet_Player(this.graphics, this.collisionCheck, 1);
        let ai_composite = ai.create(this, new Vec2(x, y), 0.3, 4, 2, 2);
        this.verletJs.composites.push(ai_composite);
        this.verletObjects.push(ai);
        this.nowParticles += ai.particleCount;
    }



    render() {
        this.graphics.clear();
        // this.player.draw();
        for (let obj of this.verletObjects) {
            obj.draw();
        }
    }

    updateWorld(deltaTime: number, winds: Uint8Array, cellsData: Uint8Array) {
        if (!this.inited) {
            return;
        }

        if (!GameStart.isPaused) {
            this.verletJs.frame(deltaTime * 1000);
            // this.player.update(deltaTime);
            for (let obj of this.verletObjects) {
                obj.update(deltaTime);
            }
            this.collisionCheck.update(winds, cellsData);
        }

        this.render();
    }

    deleteObject(obj: VerletObject) {
        this.verletJs.composites = this.verletJs.composites.filter(item => item !== obj.composite);
        let index = this.verletObjects.indexOf(obj);
        if (index != -1) {
            this.verletObjects.splice(index, 1);
        }
        this.nowParticles -= obj.particleCount;
    }
}


