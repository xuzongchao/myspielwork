import { _decorator, Component, Node } from 'cc';

export class GameUtils {
    public static getColorFromArray(arr: Uint8Array, x: number, y: number, width: number) {
        let index = x + y * width;
        index = index * 4;
        return arr[index];
    }
}


