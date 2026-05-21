import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';

async function startServer() {
  const app = express();
  const PORT = 3000;
  const httpServer = createServer(app);
  
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  // State Management (In Memory)
  // Structure: { roomId: { host: socketId, videoUrl: string, playing: boolean, time: number, updateTick: number, users: [{id, name, avatar}] } }
  const rooms = new Map();

  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('join_room', ({ roomId, username, avatar }) => {
      socket.join(roomId);
      
      if (!rooms.has(roomId)) {
        rooms.set(roomId, {
          host: socket.id,
          videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4', // sample fallback
          playing: false,
          time: 0,
          updateTick: Date.now(),
          users: []
        });
      }
      
      const room = rooms.get(roomId);
      
      // Remove any existing user with same ID just in case
      room.users = room.users.filter((u: any) => u.id !== socket.id);
      
      room.users.push({ id: socket.id, name: username || 'Anonymous', avatar });
      
      // Let everyone know about the users list update
      io.to(roomId).emit('room_update', {
        users: room.users,
        host: room.host,
        videoUrl: room.videoUrl,
        playing: room.playing,
        time: room.time
      });

      // Announce join
      io.to(roomId).emit('system_message', {
        id: crypto.randomUUID(),
        text: `${username || 'Someone'} joined the room`,
        time: new Date().toISOString()
      });

      // Send initial state to the joining user
      socket.emit('sync_state', {
        videoUrl: room.videoUrl,
        playing: room.playing,
        time: room.time
      });
    });

    socket.on('leave_room', ({ roomId }) => {
      leaveRoom(socket.id, roomId);
    });

    socket.on('disconnecting', () => {
      for (const roomId of socket.rooms) {
        if (roomId !== socket.id) {
          leaveRoom(socket.id, roomId);
        }
      }
    });

    socket.on('chat_message', ({ roomId, text, username, avatar }) => {
      io.to(roomId).emit('chat_message', {
        id: crypto.randomUUID(),
        userId: socket.id,
        username,
        avatar,
        text,
        time: new Date().toISOString()
      });
    });

    socket.on('video_change', ({ roomId, url }) => {
      const room = rooms.get(roomId);
      if (room && socket.id === room.host) {
        room.videoUrl = url;
        room.time = 0;
        room.playing = false;
        io.to(roomId).emit('video_change', { url });
      }
    });

    socket.on('video_play', ({ roomId, time }) => {
      const room = rooms.get(roomId);
      if (room && socket.id === room.host) {
        room.playing = true;
        room.time = time;
        room.updateTick = Date.now();
        socket.to(roomId).emit('video_play', { time });
      }
    });

    socket.on('video_pause', ({ roomId, time }) => {
      const room = rooms.get(roomId);
      if (room && socket.id === room.host) {
        room.playing = false;
        room.time = time;
        room.updateTick = Date.now();
        socket.to(roomId).emit('video_pause', { time });
      }
    });

    socket.on('video_seek', ({ roomId, time }) => {
      const room = rooms.get(roomId);
      if (room && socket.id === room.host) {
        room.time = time;
        room.updateTick = Date.now();
        socket.to(roomId).emit('video_seek', { time });
      }
    });

    socket.on('sync_request', ({ roomId }) => {
      // Non-host users request host state if desynced
      const room = rooms.get(roomId);
      if (room && socket.id !== room.host) {
        // Ping host to broadcast current state
        io.to(room.host).emit('host_sync_request');
      }
    });

    socket.on('host_sync_response', ({ roomId, time, playing }) => {
      const room = rooms.get(roomId);
      if (room && socket.id === room.host) {
        room.time = time;
        room.playing = playing;
        room.updateTick = Date.now();
        socket.to(roomId).emit('sync_state', { time, playing, videoUrl: room.videoUrl });
      }
    });
    
    function leaveRoom(socketId: string, roomId: string) {
      const room = rooms.get(roomId);
      if (room) {
        const user = room.users.find((u: any) => u.id === socketId);
        room.users = room.users.filter((u: any) => u.id !== socketId);
        
        io.to(roomId).emit('system_message', {
          id: crypto.randomUUID(),
          text: `${user ? user.name : 'Someone'} left the room`,
          time: new Date().toISOString()
        });

        // Reassign host if host left
        if (socketId === room.host && room.users.length > 0) {
          room.host = room.users[0].id;
          io.to(roomId).emit('system_message', {
            id: crypto.randomUUID(),
            text: `${room.users[0].name} is now the host`,
            time: new Date().toISOString()
          });
        }
        
        if (room.users.length === 0) {
          rooms.delete(roomId);
        } else {
          io.to(roomId).emit('room_update', {
            users: room.users,
            host: room.host,
            videoUrl: room.videoUrl,
            playing: room.playing,
            time: room.time
          });
        }
      }
    }
  });

  // API Route
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', activeRooms: rooms.size });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
