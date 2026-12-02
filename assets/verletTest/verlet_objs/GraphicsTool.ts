import { Color, Graphics } from "cc";
import { Vec2 } from "../../MyGame/verlet/vec2";
import { DistanceConstraint } from "../../MyGame/verlet/constraint";


export class GraphicsTool {
    static drawSquare(graphics: Graphics, pos: Vec2, size: number, lineWidth: number, color: Color) {
        graphics.strokeColor = new Color(color);

        graphics.lineWidth = lineWidth;
        graphics.moveTo(pos.x - size / 2, pos.y + size / 2);
        graphics.lineTo(pos.x + size / 2, pos.y + size / 2);
        graphics.lineTo(pos.x + size / 2, pos.y - size / 2);
        graphics.lineTo(pos.x - size / 2, pos.y - size / 2);
        graphics.close();
        graphics.stroke();
    }

    static drawLine(graphics: Graphics, pos1: Vec2, pos2: Vec2, lineWidth: number, color: Color) {
        graphics.strokeColor = new Color(color);
        graphics.lineWidth = lineWidth;
        graphics.moveTo(pos1.x, pos1.y);
        graphics.lineTo(pos2.x, pos2.y);
        graphics.stroke();
    }

    static drawLineConstraint(graphics: Graphics, constraint: DistanceConstraint, lineWidth: number, color: Color) {
        GraphicsTool.drawLine(graphics, constraint.a.pos, constraint.b.pos, lineWidth, color);
    }
}