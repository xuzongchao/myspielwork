//像素级verlet碰撞检测
import { Vec2 } from "../../MyGame/verlet/vec2";
import { Particle } from "../../MyGame/verlet/verlet";

export class CollisionCheck {
    upAndDown: Particle[];
    justDown: Particle[];
    windCell: Uint8Array;
    sandCell: Uint8Array;

    width: number;
    height: number;

    constructor(width: number, height: number) {
        this.width = width;
        this.height = height;
        this.upAndDown = [];
        this.justDown = [];
    }

    particlePos2CellPos(particle: Particle) {
        let x = Math.floor(particle.pos.x);
        let y = Math.floor(particle.pos.y);
        return x + y * this.windCell.length;
    }

    getColorFromCell(x, y) {
        let index = x + y * this.width;
        index = index * 4;
        return this.sandCell[index];
    }

    isFreePos(type: number){
        return type == 0 || type == 3 || type == 6 || type == 8 || type == 12 || type == 16;
    }

    boundJustDown() {
        for (let i = 0; i < this.justDown.length; i++) {
            let p = this.justDown[i];
            // //检查下面
            let x = Math.floor(p.pos.x);
            let y = Math.floor(p.pos.y);
            let checkx = x;
            let checky = y + 1;
            if(checky >= this.height){
                continue;
            }
            let color = this.getColorFromCell(checkx, checky);
            // if(color != 0){
            if(!this.isFreePos(color)){
                p.pos.y = checky - 1;
                p.pos.mutableSet(new Vec2(p.pos.x, checky - 1));
                p.isGround = true;
            }else{
                p.isGround = false;
            }

            


            let lastx = Math.floor(p.lastPos.x);
            let lasty = Math.floor(p.lastPos.y);
            let lastColor = this.getColorFromCell(lastx, lasty);
            // if (lastColor == 0) {
            if(this.isFreePos(lastColor)){
                let newx = Math.floor(p.pos.x);
                let newy = Math.floor(p.pos.y);
                let newColor = this.getColorFromCell(newx, newy);
                // if (newColor != 0) {
                if(!this.isFreePos(newColor)){
                    // p.pos = p.lastPos;
                    p.pos.mutableSet(new Vec2(p.lastPos.x, p.lastPos.y));

                } else {
                    
                }
            }else{
                // 
                p.pos.mutableSet(new Vec2(p.lastPos.x, p.pos.y));
            }
        }
    }

    boundUpAndDown(particle: Particle) {
        if (particle.pos.y > this.height - 1) {
            particle.pos.y = this.height - 1;
        }
    }

    addUpAndDown(particle: Particle) {
        this.upAndDown.push(particle);
    }

    addJustDown(particle: Particle) {
        this.justDown.push(particle);
    }

    update(windCell: Uint8Array, sandCell: Uint8Array) {
        this.windCell = windCell;
        this.sandCell = sandCell;
        this.boundJustDown();
    }
}