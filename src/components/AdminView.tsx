import React, { useState, useEffect } from 'react';
import { db, auth } from '../lib/firebase';
import { collection, query, onSnapshot, addDoc, Timestamp } from 'firebase/firestore';
import { User } from 'firebase/auth';
import { 
  Calendar, 
  Plus, 
  Users, 
  MapPin, 
  Clock, 
  LogOut, 
  BarChart3,
  CalendarDays
} from 'lucide-react';
import QRCode from 'react-qr-code';
import { format } from 'date-fns';

interface AdminViewProps {
  user: User;
}

export default function AdminView({ user }: AdminViewProps) {
  const [events, setEvents] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newEvent, setNewEvent] = useState({
    title: '',
    description: '',
    startTime: '',
    endTime: '',
    lat: '',
    lng: '',
    radius: '50'
  });

  useEffect(() => {
    const q = query(collection(db, 'events'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setEvents(docs);
    });
    return () => unsubscribe();
  }, []);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const qrToken = Math.random().toString(36).substring(7);
      await addDoc(collection(db, 'events'), {
        ...newEvent,
        startTime: new Date(newEvent.startTime).toISOString(),
        endTime: new Date(newEvent.endTime).toISOString(),
        location: {
          latitude: parseFloat(newEvent.lat),
          longitude: parseFloat(newEvent.lng),
          radius: parseFloat(newEvent.radius)
        },
        qrToken,
        creatorUid: user.uid,
        createdAt: new Date().toISOString()
      });
      setShowCreate(false);
      setNewEvent({ title: '', description: '', startTime: '', endTime: '', lat: '', lng: '', radius: '50' });
    } catch (error) {
      console.error('Failed to create event:', error);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6 flex flex-col gap-8">
      {/* Header */}
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <BarChart3 className="text-blue-600" />
            Admin Dashboard
          </h1>
          <p className="text-slate-500">Welcome back, {user.displayName}</p>
        </div>
        <button 
          onClick={() => auth.signOut()}
          className="p-3 rounded-full hover:bg-slate-100 text-slate-600 transition-colors"
        >
          <LogOut className="w-6 h-6" />
        </button>
      </header>

      {/* Stats Quick Look */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center">
            <CalendarDays className="text-blue-600" />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Total Events</p>
            <p className="text-2xl font-bold text-slate-900">{events.length}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4">
          <div className="w-12 h-12 bg-green-50 rounded-2xl flex items-center justify-center">
            <Users className="text-green-600" />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Active Students</p>
            <p className="text-2xl font-bold text-slate-900">--</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4">
          <div className="w-12 h-12 bg-purple-50 rounded-2xl flex items-center justify-center">
            <Clock className="text-purple-600" />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Avg. Attendance</p>
            <p className="text-2xl font-bold text-slate-900">--%</p>
          </div>
        </div>
      </div>

      {/* Events Section */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Active Events
          </h2>
          <button 
            onClick={() => setShowCreate(!showCreate)}
            className="bg-blue-600 text-white px-5 py-2.5 rounded-2xl font-medium flex items-center gap-2 hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200"
          >
            <Plus className="w-5 h-5" />
            Create Event
          </button>
        </div>

        {showCreate && (
          <form onSubmit={handleCreateEvent} className="bg-white p-8 rounded-3xl border border-blue-100 mb-8 grid grid-cols-1 md:grid-cols-2 gap-6 shadow-xl shadow-blue-50">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Event Title</label>
                <input required value={newEvent.title} onChange={e => setNewEvent({...newEvent, title: e.target.value})} className="w-full bg-slate-50 border-0 rounded-xl p-3 focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Description</label>
                <textarea value={newEvent.description} onChange={e => setNewEvent({...newEvent, description: e.target.value})} className="w-full bg-slate-50 border-0 rounded-xl p-3 focus:ring-2 focus:ring-blue-500 outline-none" rows={3} />
              </div>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Start Time</label>
                  <input required type="datetime-local" value={newEvent.startTime} onChange={e => setNewEvent({...newEvent, startTime: e.target.value})} className="w-full bg-slate-50 border-0 rounded-xl p-3 focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">End Time</label>
                  <input required type="datetime-local" value={newEvent.endTime} onChange={e => setNewEvent({...newEvent, endTime: e.target.value})} className="w-full bg-slate-50 border-0 rounded-xl p-3 focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Lat</label>
                  <input required type="number" step="any" value={newEvent.lat} onChange={e => setNewEvent({...newEvent, lat: e.target.value})} className="w-full bg-slate-50 border-0 rounded-xl p-3 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="10.7626" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Lng</label>
                  <input required type="number" step="any" value={newEvent.lng} onChange={e => setNewEvent({...newEvent, lng: e.target.value})} className="w-full bg-slate-50 border-0 rounded-xl p-3 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="106.6601" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Radius (m)</label>
                  <input required type="number" value={newEvent.radius} onChange={e => setNewEvent({...newEvent, radius: e.target.value})} className="w-full bg-slate-50 border-0 rounded-xl p-3 focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
              </div>
              <button type="submit" className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold mt-2">Finalize & Create</button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map(event => (
            <div key={event.id} className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow flex flex-col">
              <div className="flex justify-between items-start mb-4">
                <h3 className="font-bold text-slate-900 text-lg leading-tight">{event.title}</h3>
                <span className="bg-blue-50 text-blue-600 text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wider">Active</span>
              </div>
              <p className="text-slate-500 text-sm mb-6 line-clamp-2">{event.description}</p>
              
              <div className="flex flex-col gap-2 mb-6">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Clock className="w-3.5 h-3.5" />
                  {format(new Date(event.startTime), 'MMM d, HH:mm')} - {format(new Date(event.endTime), 'HH:mm')}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <MapPin className="w-3.5 h-3.5" />
                  {event.location.latitude.toFixed(4)}, {event.location.longitude.toFixed(4)} ({event.location.radius}m)
                </div>
              </div>

              <div className="mt-auto pt-4 border-t border-slate-50 flex items-center justify-between">
                <div className="p-2 bg-slate-50 rounded-xl">
                  <QRCode size={64} value={JSON.stringify({ id: event.id, token: event.qrToken })} />
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase font-bold text-slate-400 tracking-widest">Entry Code</p>
                  <p className="font-mono font-bold text-slate-900 uppercase">{event.qrToken}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
