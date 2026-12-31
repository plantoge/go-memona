
# MEMONA — Immersive Underwater Memory Universe

## 1. Project Overview

Build an immersive, interactive AI memory visualization application called **Memona**, where interconnected Markdown memory files exist inside a living, abstract underwater ecosystem.

Memona serves as a shared memory system that can be accessed by different AI agents and harnesses, allowing them to retrieve context, knowledge, previous decisions, and project history across sessions.

The application must feel like a premium interactive generative art experience combined with a functional knowledge graph.

## 2. Technology Stack

Use:

- **Golang** — backend, memory indexing, API, and memory relationships.
- **Svelte + TypeScript** — frontend application and reactive state.
- **Three.js** — 3D visualization, particle systems, camera, shaders, and memory nodes.
- **Motion.dev** — interface animation, layout transitions, and micro-interactions.
- **Markdown** — primary memory file format.

References:

- https://threejs.org/
- https://motion.dev/

Inspect the existing repository before implementation. Preserve existing architecture, functionality, and conventions whenever possible. Do not unnecessarily replace working components.

## 3. Visual Direction

The primary visual inspiration is the animated particle-based hero experience on Motion.dev.

Do not reproduce its exact website, branding, logo, or layout. Instead, create an original underwater interpretation using similar generative particle techniques.

The visual style should be:

- Cinematic
- Immersive
- Organic
- Minimalist
- Elegant
- Dark
- Bioluminescent
- Futuristic but not a game interface

Avoid traditional dashboard aesthetics, card grids, oversized panels, and excessive interface decoration.

The application should feel like exploring a living ocean of interconnected AI memories.

## 4. Full-Screen Layout

Create a full-screen 3D canvas occupying the entire available viewport.

Only use **one minimalist header at the top** for navigation.

Header contents:

- Memona logo and name
- Ocean View
- Graph View
- Memories
- Search
- Settings

The header should have a subtle translucent dark background, gentle backdrop blur, and smooth Motion.dev transitions.

Do not create permanent left sidebars, right sidebars, bottom navigation bars, floating dashboards, or unnecessary panels.

When a memory is selected, show its content in a temporary, compact Markdown viewer or modal. Close it using Escape or a close button.

Keep the 3D experience visible and dominant.

## 5. Animated Underwater Background

The background is a critical part of the experience. It must never look static or empty.

Create a procedural underwater environment using Three.js and custom GPU shaders.

Include:

- Thousands of microscopic bioluminescent particles.
- Slowly flowing underwater currents.
- Subtle volumetric-style light rays.
- Floating plankton.
- Particle-based jellyfish silhouettes.
- Organic wave-like particle formations.
- Multiple depth layers with parallax.
- Soft, slowly changing ocean lighting.
- Subtle atmospheric fog and depth fading.

Marine organisms should be constructed from luminous point clouds rather than heavy, solid 3D meshes.

The visual should resemble generative digital art, where thousands of individual light particles form recognizable organic structures.

Keep background animation slow, elegant, and continuous.

Do not make it look like a cartoon aquarium or an outer-space galaxy.

## 6. Memory Nodes

Every Markdown file represents one interactive memory node.

Each memory node should appear as a small, luminous point floating in 3D space.

Important memories can have stronger brightness, a slightly larger radius, or additional particle formations.

Group related memories into organic clusters resembling:

- Jellyfish
- Coral colonies
- Schools of plankton
- Bioluminescent underwater organisms

Each cluster represents a collection, topic, or semantic relationship.

Node colors should communicate memory categories while maintaining a harmonious underwater palette.

Example:

- Cyan: Architecture
- Blue: Projects
- Purple: Research and design
- Gold: Important memories
- Green: Active sessions
- Muted blue: Archived memories

Visually distinguish actual interactive memory nodes from purely decorative background particles.

Do not create one expensive 3D model for every Markdown file.

## 7. Organic Node Animation

Memory nodes must not appear stiff or static.

Implement:

- Floating motion.
- Gentle sinusoidal movement.
- Organic breathing effects.
- Subtle brightness oscillation.
- Depth-based movement.
- Smooth cluster motion.
- Soft gravitational attraction between related memories.

The positions of nodes may drift slightly, but their spatial relationships should remain stable enough for users to navigate and remember locations.

Avoid excessive randomness, chaotic movement, or motion that makes nodes difficult to select.

## 8. Memory Connections

Represent relationships between memories as thin bioluminescent currents.

Connections should:

- Form smooth, organic curves.
- Move gently with surrounding memory nodes.
- Display small light particles traveling between connected memories.
- Become brighter when a memory is selected.
- Fade when unrelated to the current selection.

Do not render every possible connection with full brightness.

Use edge filtering, relationship strength, and level-of-detail techniques to prevent visual clutter as the number of memories increases.

When an AI agent accesses a memory, visualize that activity as a small pulse of light moving through the relevant connections.

## 9. Camera and Mouse Interaction

Implement intuitive 3D navigation.

### Mouse Wheel

Use mouse scroll for smooth zoom in and zoom out.

Requirements:

- Scroll up: zoom in.
- Scroll down: zoom out.
- Preserve the cursor's focal position where practical.
- Apply smooth damping and interpolation.
- Define reasonable minimum and maximum zoom distances.
- Prevent sudden camera jumps.
- Prevent accidental webpage scrolling while interacting with the 3D canvas.

As the camera zooms in, gradually reveal individual nodes, connections, and memory labels.

As the camera zooms out, automatically simplify the scene into clusters of luminous particles.

### Additional interactions

- Left mouse drag: orbit the scene.
- Right mouse drag: pan the camera.
- Mouse movement: subtle environmental parallax.
- Hover over a memory: highlight the node and display its title.
- Click a memory: smoothly move the camera toward the selected node.
- Double-click a cluster: smoothly zoom into that cluster.
- Escape: close the Markdown viewer or clear selection.
- Touch devices: support pinch-to-zoom and drag gestures.

All camera transitions should feel fluid and cinematic.

## 10. Semantic Zoom

Implement multiple levels of visual detail.

### Global View

When zoomed out:

- Display the complete underwater memory ecosystem.
- Represent dense clusters using point clouds.
- Hide individual memory titles.
- Render only important cross-cluster connections.

### Cluster View

When zoomed closer:

- Reveal individual memory nodes.
- Display relevant relationships.
- Increase visual detail.
- Show selected cluster information.

### Memory View

When focused on a memory:

- Highlight the selected memory.
- Display directly connected memories.
- Dim unrelated nodes.
- Reveal Markdown content when requested.

Transitions between these levels must be smooth, without abrupt changes or unnecessary screen reloads.

## 11. Motion.dev Integration

Use Motion.dev for interface-level animation and transitions.

Implement:

- Header entrance animation.
- Navigation transitions.
- Search expansion.
- Tooltip animation.
- Markdown viewer entrance and exit.
- Button hover and press feedback.
- Smooth opacity and scale transitions.
- Shared layout transitions where appropriate.

Use a Svelte-compatible integration or Motion's JavaScript APIs. Do not introduce React solely to use Motion.

Use Three.js shaders and its render loop for large-scale scene animations rather than creating thousands of individual interface animation instances.

## 12. Performance and Scalability

Design Memona for:

- 100 memories
- 512 memories
- 1,024 memories
- 5,000+ memories
- Eventually 10,000+ memories

Use the following optimization techniques:

- Three.js BufferGeometry.
- THREE.Points for large particle collections.
- InstancedMesh where repeated geometry is necessary.
- GPU-based particle animation through ShaderMaterial.
- Typed arrays and batched rendering.
- Frustum culling.
- Adaptive level of detail.
- Adaptive device pixel ratio.
- Spatial indexing for efficient node selection.
- Web Workers for expensive graph layout and clustering.
- Lazy loading of Markdown content.
- Efficient memory and geometry disposal.
- Pause or reduce rendering when the browser tab is hidden.
- Respect prefers-reduced-motion.

Do not create thousands of DOM elements for visual memory nodes.

Avoid recalculating the entire graph layout on every animation frame.

Aim for smooth 60 FPS on capable desktop devices, with adaptive quality settings for lower-powered devices.

Treat FPS as a performance target, not a guaranteed result. Benchmark and report actual performance.

## 13. Backend and Memory Integration

Keep Markdown files as the source of truth.

Integrate with the existing Golang memory engine, if available.

Load memory metadata first:

- Unique memory ID
- Title
- File path
- Tags
- Collection
- Relationships
- Importance
- Creation timestamp
- Last accessed timestamp

Load full Markdown content only when necessary.

Support future integration with different AI harnesses through an appropriate API or MCP server.

If real memory data is not yet available, generate reproducible demo datasets containing 128, 512, and 1,024 interconnected Markdown memory records for development and performance testing.

Clearly distinguish demo data from real memory data.

## 14. Color Palette

Use an elegant, dark underwater palette:

- Abyss background: `#03080D`
- Deep ocean: `#071923`
- Ocean blue: `#123B52`
- Bioluminescent teal: `#42E8D4`
- Luminous cyan: `#76F5FF`
- Soft violet: `#A78BFA`
- Core memory gold: `#F4D58D`
- Text: `#E6F1F4`

Use glow effects selectively. Preserve deep black space and strong visual contrast so the particles feel luminous.

## 15. Execution and Acceptance Criteria

Do not stop at planning or provide only code snippets.

Implement the features directly in the project.

The finished implementation must:

- Render a full-screen animated underwater particle ecosystem.
- Provide only one permanent navigation header.
- Support smooth mouse-wheel zoom.
- Support orbit, pan, hover, and node selection.
- Display hundreds or thousands of interconnected memory nodes.
- Provide readable Markdown content on demand.
- Use scalable GPU-oriented rendering.
- Maintain a responsive and minimal interface.
- Handle mobile and desktop layouts.
- Preserve meaningful interactions when background animation is paused.

Inspect, build, and test the application using the available project tooling. Fix runtime errors, rendering issues, layout problems, and performance bottlenecks.

Report what was implemented, what was tested, measured performance where available, and any remaining limitations.

The final experience should feel like:

**A living ocean of knowledge, where every light represents a memory and every current represents a connection.**
