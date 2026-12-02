
/*
Copyright 2013 Sub Protocol and other contributors
http://subprotocol.com/

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
*/


// var Vec2 = require('./vec2')
import { PinConstraint, Constraint, DistanceConstraint } from './constraint';
import { Vec2 } from './vec2'


export class Particle {
	pos: Vec2;
	lastPos: Vec2;
	isGround: boolean;

	constructor(pos: Vec2) {
		this.pos = (new Vec2()).mutableSet(pos);
		this.lastPos = (new Vec2()).mutableSet(pos);
	}



	draw(ctx) {
		ctx.beginPath();
		ctx.arc(this.pos.x, this.pos.y, 2, 0, 2 * Math.PI);
		ctx.fillStyle = "#2dad8f";
		ctx.fill();
	}
}

export class VerletJS {
	width: number;
	height: number;
	mouse: Vec2;
	mouseDown: boolean;
	draggedEntity: Particle;
	selectionRadius: number;
	highlightColor: string;

	// simulation params
	gravity = new Vec2(0, 0.2);
	friction = 0.99;
	groundFriction = 0.8;

	// holds composite entities
	composites = [];

	Composite = Composite;

	constructor(width, height) {
		this.width = width;
		this.height = height;
		this.mouse = new Vec2(0, 0);
		this.mouseDown = false;
		this.draggedEntity = null;
		this.selectionRadius = 20;
		this.highlightColor = "#4f545c";
	}

	bounds(particle: Particle) {
		if (particle.pos.y > this.height - 1)
			particle.pos.y = this.height - 1;

		if (particle.pos.x < 0)
			particle.pos.x = 0;

		if (particle.pos.x > this.width - 1)
			particle.pos.x = this.width - 1;

		if(particle.pos.y < 0)
			particle.pos.y = 0;
	}


	frame(step) {
		var i, j, c;

		for (c in this.composites) {
			for (i in this.composites[c].particles) {
				var particles = this.composites[c].particles;

				// calculate velocity
				var velocity = particles[i].pos.sub(particles[i].lastPos).scale(this.friction);

				// ground friction
				if (particles[i].pos.y >= this.height - 1 && velocity.length2() > 0.000001) {
					var m = velocity.length();
					velocity.x /= m;
					velocity.y /= m;
					velocity.mutableScale(m * this.groundFriction);
				}else if(particles[i].isGround && velocity.length2() > 0.000001){
					var m = velocity.length();
					velocity.x /= m;
					velocity.y /= m;
					velocity.mutableScale(m * this.groundFriction);
				}

				// save last good state
				particles[i].lastPos.mutableSet(particles[i].pos);

				// gravity
				particles[i].pos.mutableAdd(this.gravity);

				// inertia  
				particles[i].pos.mutableAdd(velocity);
			}
		}

		// handle dragging of entities
		if (this.draggedEntity)
			this.draggedEntity.pos.mutableSet(this.mouse);

		// relax
		var stepCoef = 1 / step;
		for (c in this.composites) {
			var constraints = this.composites[c].constraints;
			for (i = 0; i < step; ++i)
				for (j in constraints)
					constraints[j].relax(stepCoef);
		}

		// bounds checking
		for (c in this.composites) {
			var particles = this.composites[c].particles;
			for (i in particles)
				this.bounds(particles[i]);
		}
	}


	draw() {
		
	}

	nearestEntity() {
		var c, i;
		var d2Nearest = 0;
		var entity = null;
		var constraintsNearest = null;

		// find nearest point
		for (c in this.composites) {
			var particles = this.composites[c].particles;
			for (i in particles) {
				var d2 = particles[i].pos.dist2(this.mouse);
				if (d2 <= this.selectionRadius * this.selectionRadius && (entity == null || d2 < d2Nearest)) {
					entity = particles[i];
					constraintsNearest = this.composites[c].constraints;
					d2Nearest = d2;
				}
			}
		}

		// search for pinned constraints for this entity
		for (i in constraintsNearest)
			if (constraintsNearest[i] instanceof PinConstraint && constraintsNearest[i].a == entity)
				entity = constraintsNearest[i];

		return entity;
	}


	point(pos: Vec2) {
		var composite = new this.Composite();
		composite.particles.push(new Particle(pos));
		this.composites.push(composite);
		return composite;
	}

	lineSegments(vertices, stiffness) {
		var i;

		var composite = new this.Composite();

		for (i in vertices) {
			composite.particles.push(new Particle(vertices[i]));
			if (i > 0)
				composite.constraints.push(new DistanceConstraint(composite.particles[i], composite.particles[i - 1], stiffness));
		}

		this.composites.push(composite);
		return composite;
	}

	cloth(origin, width, height, segments, pinMod, stiffness) {

		var composite = new this.Composite();

		var xStride = width / segments;
		var yStride = height / segments;

		var x, y;
		for (y = 0; y < segments; ++y) {
			for (x = 0; x < segments; ++x) {
				var px = origin.x + x * xStride - width / 2 + xStride / 2;
				var py = origin.y + y * yStride - height / 2 + yStride / 2;
				composite.particles.push(new Particle(new Vec2(px, py)));

				if (x > 0)
					composite.constraints.push(new DistanceConstraint(composite.particles[y * segments + x], composite.particles[y * segments + x - 1], stiffness));

				if (y > 0)
					composite.constraints.push(new DistanceConstraint(composite.particles[y * segments + x], composite.particles[(y - 1) * segments + x], stiffness));
			}
		}

		for (x = 0; x < segments; ++x) {
			if (x % pinMod == 0)
				composite.pin(x);
		}

		this.composites.push(composite);
		return composite;
	}

	tire(origin, radius, segments, spokeStiffness, treadStiffness) {
		var stride = (2 * Math.PI) / segments;
		var i;

		var composite = new this.Composite();

		// particles
		for (i = 0; i < segments; ++i) {
			var theta = i * stride;
			composite.particles.push(new Particle(new Vec2(origin.x + Math.cos(theta) * radius, origin.y + Math.sin(theta) * radius)));
		}

		var center = new Particle(origin);
		composite.particles.push(center);

		// constraints
		for (i = 0; i < segments; ++i) {
			composite.constraints.push(new DistanceConstraint(composite.particles[i], composite.particles[(i + 1) % segments], treadStiffness));
			composite.constraints.push(new DistanceConstraint(composite.particles[i], center, spokeStiffness))
			composite.constraints.push(new DistanceConstraint(composite.particles[i], composite.particles[(i + 5) % segments], treadStiffness));
		}

		this.composites.push(composite);
		return composite;
	}
}


export class Composite {
	particles: Particle[];
	constraints: Constraint[];

	drawParticles: (ctx: CanvasRenderingContext2D, composite: Composite) => void;
	drawConstraints: (ctx: CanvasRenderingContext2D, composite: Composite) => void;

	constructor() {
		this.particles = [];
		this.constraints = [];
		this.drawParticles = null;
		this.drawConstraints = null;
	}


	pin(index, pos = null) {
		pos = pos || this.particles[index].pos;
		var pc = new PinConstraint(this.particles[index], pos);
		this.constraints.push(pc);
		return pc;
	}
}