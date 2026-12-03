// テスト用の小道具
import { CONFIG } from '../src/config.js';

/** 猫の頭をじゃらしの位置に置く（次のフレームで捕まる） */
export function putCatOnToy(g, cat = g.cat) {
  const r = CONFIG.cat.radius * cat.size;
  cat.facing = 1;
  cat.x = g.toy.x - CONFIG.cat.head.x * r;
  cat.y = g.toy.y + CONFIG.cat.head.y * r;
  cat.vx = 0;
  cat.vy = 0;
}

/** 捕まらないよう猫を部屋の端の床に置き続ける */
export function keepCatAway(g) {
  for (const cat of g.cats) {
    cat.x = g.toy.x < CONFIG.field.width / 2 ? CONFIG.field.width - 40 : 40;
    cat.y = CONFIG.field.floorY;
    cat.vx = 0;
    cat.vy = 0;
    cat.onGround = true;
    cat.state = 'chase';
  }
}
