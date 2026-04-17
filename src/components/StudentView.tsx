import { useState, useEffect, useRef } from 'react';
import { db, auth, storage } from '../lib/firebase';
import { collection, query, onSnapshot, doc, getDoc, updateDoc, setDoc } from 'firebase/firestore';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { User } from 'firebase/auth';
import { 
  Camera, 
  QrCode, 
  MapPin, 
  CheckCircle2, 
  AlertCircle,
  Loader2,
  UserCircle,
  ShieldCheck,
  LogOut,
  ChevronRight,
  Clock,
  Calendar
} from 'lucide-react';
import { BrowserMultiFormatReader } from '@zxing/library';
import { calculateDistance } from '../lib/utils';
import { verifyFace } from '../lib/gemini';
import { format } from 'date-fns';

interface StudentViewProps {
  user: User;
}

export default function StudentView({ user }: StudentViewProps) {
  const [profile, setProfile] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [activeStep, setActiveStep] = useState<'list' | 'qr' | 'face' | 'success'>('list');
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [status, setStatus] = useState({ loading: false, message: '', error: '' });
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const codeReader = useRef(new BrowserMultiFormatReader());

  useEffect(() => {
    const fetchProfile = async () => {
      const d = await getDoc(doc(db, 'users', user.uid));
      if (d.exists()) setProfile(d.data());
    };
    fetchProfile();

    const q = query(collection(db, 'events'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setEvents(docs);
    });
    return () => unsubscribe();
  }, [user.uid]);

  const startQRScanner = async () => {
    setActiveStep('qr');
    setStatus({ loading: false, message: 'Align QR inside the box', error: '' });
    
    try {
      const videoDevices = await codeReader.current.listVideoInputDevices();
      const firstDeviceId = videoDevices[0].deviceId;
      
      codeReader.current.decodeFromVideoDevice(firstDeviceId, videoRef.current!, (result, err) => {
        if (result) {
          try {
            const data = JSON.parse(result.getText());
            const event = events.find(e => e.id === data.id && e.qrToken === data.token);
            if (event) {
              codeReader.current.reset();
              handleCheckLocation(event);
            } else {
              setStatus(s => ({ ...s, error: 'Invalid or expired QR code' }));
            }
          } catch (e) {
            setStatus(s => ({ ...s, error: 'Malformed QR code' }));
          }
        }
      });
    } catch (e) {
      console.error(e);
      setStatus(s => ({ ...s, error: 'Camera access denied' }));
    }
  };

  const handleCheckLocation = (event: any) => {
    setStatus({ loading: true, message: 'Verifying location...', error: '' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const dist = calculateDistance(
          pos.coords.latitude, 
          pos.coords.longitude, 
          event.location.latitude, 
          event.location.longitude
        );
        
        if (dist <= event.location.radius) {
          setSelectedEvent(event);
          setActiveStep('face');
          startFaceCamera();
        } else {
          setActiveStep('list');
          setStatus({ loading: false, message: '', error: `You are too far away (${Math.round(dist)}m)` });
        }
      },
      (err) => {
        setActiveStep('list');
        setStatus({ loading: false, message: '', error: 'Geolocation denied' });
      }
    );
  };

  const startFaceCamera = async () => {
    setStatus({ loading: false, message: 'Look at the camera', error: '' });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (e) {
      setStatus(s => ({ ...s, error: 'Camera access denied' }));
    }
  };

  const takeProfilePhoto = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    context?.drawImage(videoRef.current, 0, 0);
    const dataUrl = canvas.toDataURL('image/jpeg');
    
    setStatus({ loading: true, message: 'Saving profile...', error: '' });
    try {
      const storageRef = ref(storage, `profiles/${user.uid}.jpg`);
      await uploadString(storageRef, dataUrl, 'data_url');
      const url = await getDownloadURL(storageRef);
      await updateDoc(doc(db, 'users', user.uid), { photoURL: url });
      setProfile({ ...profile, photoURL: url });
      
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(t => t.stop());
      setStatus({ loading: false, message: '', error: '' });
    } catch (e) {
      console.error(e);
      setStatus({ loading: false, message: '', error: 'Failed to save photo' });
    }
  };

  const handleVerifyCheckIn = async () => {
    if (!videoRef.current || !canvasRef.current || !profile.photoURL) return;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    context?.drawImage(videoRef.current, 0, 0);
    const capturedBase64 = canvas.toDataURL('image/jpeg');

    setStatus({ loading: true, message: 'AI Verification in progress...', error: '' });
    
    // Stop camera
    const stream = videoRef.current.srcObject as MediaStream;
    stream.getTracks().forEach(t => t.stop());

    const result = await verifyFace(capturedBase64, profile.photoURL);
    
    if (result.match) {
      const attendanceId = `${user.uid}_${selectedEvent.id}`;
      await setDoc(doc(db, 'attendance', attendanceId), {
        id: attendanceId,
        uid: user.uid,
        eventId: selectedEvent.id,
        timestamp: new Date().toISOString(),
        status: 'present',
        aiVerified: true,
        aiConfidence: result.confidence
      });
      setActiveStep('success');
      setStatus({ loading: false, message: 'Check-in Successful!', error: '' });
    } else {
      setActiveStep('list');
      setStatus({ loading: false, message: '', error: `Face verification failed: ${result.reason}` });
    }
  };

  if (!profile?.photoURL) {
    return (
      <div className="max-w-md mx-auto p-6 h-screen flex flex-col justify-center gap-8">
        <div className="text-center">
          <ShieldCheck className="w-16 h-16 text-blue-600 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-slate-900">Finalize Profile</h2>
          <p className="text-slate-500 mt-2">We need a base photo of your face for identity verification.</p>
        </div>
        
        <div className="relative rounded-3xl overflow-hidden bg-black aspect-[3/4] shadow-2xl">
          <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
          <canvas ref={canvasRef} className="hidden" />
          {!status.loading && (
            <div className="absolute inset-0 border-2 border-white/50 m-12 rounded-full border-dashed pointer-events-none" />
          )}
          {status.loading && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <Loader2 className="w-10 h-10 text-white animate-spin" />
            </div>
          )}
        </div>

        <button 
          onClick={profile ? takeProfilePhoto : () => {}} 
          disabled={status.loading}
          className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-blue-700 disabled:opacity-50"
        >
          {status.loading ? 'Saving...' : <><Camera /> Capture Profile Photo</>}
        </button>
        
        {!profile && (
          <button onClick={() => startFaceCamera()} className="text-blue-600 font-bold underline">Start Camera</button>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto p-6 flex flex-col gap-6">
      {/* Header */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <img src={profile.photoURL} className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-sm" referrerPolicy="no-referrer" />
            <div className="absolute -bottom-1 -right-1 p-0.5 bg-green-500 rounded-full border-2 border-white">
              <CheckCircle2 className="w-2.5 h-2.5 text-white" />
            </div>
          </div>
          <div>
            <h1 className="font-bold text-slate-900 tracking-tight leading-none uppercase text-sm">{user.displayName}</h1>
            <p className="text-[10px] text-slate-400 font-mono mt-1">STUDENT ID: {profile.studentId || 'N/A'}</p>
          </div>
        </div>
        <button onClick={() => auth.signOut()} className="text-slate-400"><LogOut className="w-5 h-5" /></button>
      </header>

      {/* Main Action Banner */}
      {activeStep === 'list' && (
        <button 
          onClick={() => startQRScanner()}
          className="w-full bg-slate-900 text-white p-8 rounded-[2rem] flex flex-col items-center text-center gap-4 group hover:bg-slate-800 transition-all shadow-xl shadow-slate-200"
        >
          <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
            <QrCode className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight">Scan QR to Check-in</h2>
            <p className="text-slate-400 text-sm mt-1">Find a code at your event or dormitory</p>
          </div>
        </button>
      )}

      {/* Workflow UI */}
      {(activeStep === 'qr' || activeStep === 'face') && (
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              {activeStep === 'qr' ? <QrCode className="w-5 h-5" /> : <Camera className="w-5 h-5" />}
              {activeStep === 'qr' ? 'Scanning QR...' : 'Face Verification'}
            </h2>
            <button onClick={() => { codeReader.current.reset(); setActiveStep('list'); }} className="text-sm text-slate-400">Cancel</button>
          </div>

          <div className="relative rounded-3xl overflow-hidden bg-black aspect-square shadow-2xl">
            <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
            {activeStep === 'qr' && (
              <div className="absolute inset-0 border-2 border-white/20 m-16 rounded-2xl border-dashed">
                <div className="absolute inset-0 border-2 border-blue-500 m-8 rounded-lg animate-pulse" />
              </div>
            )}
            {activeStep === 'face' && (
              <div className="absolute inset-0 border-2 border-white/30 m-12 rounded-full border-dashed" />
            )}
            {status.loading && (
              <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center p-6 text-center">
                <Loader2 className="w-10 h-10 text-white animate-spin mb-4" />
                <p className="text-white font-medium">{status.message}</p>
              </div>
            )}
          </div>

          {activeStep === 'face' && !status.loading && (
            <button 
              onClick={handleVerifyCheckIn}
              className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2"
            >
              Verify My Identity
            </button>
          )}

          {status.error && (
            <div className="p-4 bg-red-50 text-red-600 rounded-2xl flex items-center gap-3 text-sm font-medium">
              <AlertCircle className="shrink-0" />
              {status.error}
            </div>
          )}
        </div>
      )}

      {activeStep === 'success' && (
        <div className="flex flex-col items-center text-center p-8 bg-green-50 rounded-[2rem] gap-4 border border-green-100">
          <div className="w-20 h-20 bg-green-500 rounded-full flex items-center justify-center text-white shadow-lg shadow-green-200">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-green-900">Check-in Complete</h2>
            <p className="text-green-700 mt-1">Your attendance has been recorded for <b>{selectedEvent?.title}</b>.</p>
          </div>
          <button 
            onClick={() => setActiveStep('list')}
            className="mt-4 bg-green-600 text-white px-8 py-3 rounded-2xl font-bold"
          >
            Done
          </button>
        </div>
      )}

      {/* Events List */}
      {activeStep === 'list' && (
        <section className="flex flex-col gap-4">
          <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest pl-1 pt-4 flex items-center gap-2">
            <Calendar className="w-4 h-4" />
            Active Events ({events.length})
          </h3>
          <div className="flex flex-col gap-3">
            {events.map(event => (
              <div key={event.id} className="bg-white p-5 rounded-3xl border border-slate-100 flex items-center justify-between group hover:border-blue-200 transition-colors">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-slate-50 rounded-2xl flex flex-col items-center justify-center group-hover:bg-blue-50 transition-colors">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">{format(new Date(event.startTime), 'MMM')}</span>
                    <span className="text-lg font-bold text-slate-900 leading-none">{format(new Date(event.startTime), 'd')}</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">{event.title}</h4>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {format(new Date(event.startTime), 'HH:mm')} - {format(new Date(event.endTime), 'HH:mm')}
                    </p>
                  </div>
                </div>
                <ChevronRight className="text-slate-300 w-5 h-5 group-hover:text-blue-500 transition-colors" />
              </div>
            ))}
            {events.length === 0 && (
              <div className="text-center p-12 bg-slate-50/50 rounded-3xl border border-dashed border-slate-200">
                <p className="text-slate-400 text-sm">No scheduled events found.</p>
              </div>
            )}
          </div>
        </section>
      )}
      
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
