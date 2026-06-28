import { useState, useEffect } from 'react';
import { 
  Play, 
  CheckCircle, 
  XCircle, 
  Plus, 
  Trash, 
  Edit,
  Server, 
  Clock, 
  Terminal, 
  LogOut,
  RefreshCw,
  X,
  LayoutDashboard,
  Settings

} from 'lucide-react';


// 타입 정의
interface Task {
  id: number;
  name: string;
  description: string;
  command: string;
  taskStatus: 'ACTIVE' | 'INACTIVE' | 'RUNNING';
  cronExpression: string;
  createdAt: string;
}

interface ExecutionLog {
  id: number;
  taskId: number;
  taskName: string;
  executionStatus: 'SUCCESS' | 'FAILED' | 'RUNNING';
  output: string;
  executedBy: string;
  executedAt: string;
  executionTimeMs: number;
}

export default function App() {
  // 모크 데이터 설정 (API 서버가 뜨기 전에도 완벽히 렌더링되게 함)
  const initialTasks: Task[] = [
    {
      id: 1,
      name: "Docker 컨테이너 리소스 정리",
      description: "사용하지 않는 컨테이너, 네트워크, 이미지 및 볼륨을 일괄 정리하여 디스크 여유 용량을 확보합니다.",
      command: "docker system prune -af --volumes",
      taskStatus: "ACTIVE",
      cronExpression: "0 0 4 * * ?",
      createdAt: "2026-06-25T04:00:00"
    },
    {
      id: 2,
      name: "Linux 서버 임시 로그 삭제",
      description: "/tmp 디렉토리의 7일 이상 된 미사용 로그 파일을 자동 삭제합니다.",
      command: "find /tmp -type f -name '*.log' -mtime +7 -delete",
      taskStatus: "ACTIVE",
      cronExpression: "0 0 3 * * ?",
      createdAt: "2026-06-25T03:00:00"
    },
    {
      id: 3,
      name: "Nginx 캐시 디렉토리 클리어",
      description: "캐시 디렉토리 내부의 모든 임시 버퍼 데이터를 소거합니다.",
      command: "rm -rf /var/cache/nginx/*",
      taskStatus: "INACTIVE",
      cronExpression: "Manual Only",
      createdAt: "2026-06-25T12:00:00"
    }
  ];

  const initialLogs: ExecutionLog[] = [
    {
      id: 101,
      taskId: 1,
      taskName: "Docker 컨테이너 리소스 정리",
      executionStatus: "SUCCESS",
      output: "[INFO] Starting docker system prune...\nTotal reclaimed space: 14.82 GB\nDeleted Containers: 4\nDeleted Images: 21\nDeleted Volumes: 2\nCleanup completed successfully.",
      executedBy: "SYSTEM_SCHEDULER",
      executedAt: "2026-06-26T04:00:01",
      executionTimeMs: 4820
    },
    {
      id: 102,
      taskId: 2,
      taskName: "Linux 서버 임시 로그 삭제",
      executionStatus: "SUCCESS",
      output: "[INFO] Scanning /tmp for old logs...\n[INFO] Found 14 files older than 7 days.\nDeleted /tmp/auth_20260618.log\nDeleted /tmp/nginx_access_20260617.log\nLog cleanup completed.",
      executedBy: "admin@infra.com",
      executedAt: "2026-06-26T01:12:30",
      executionTimeMs: 1250
    },
    {
      id: 103,
      taskId: 3,
      taskName: "Nginx 캐시 디렉토리 클리어",
      executionStatus: "FAILED",
      output: "[INFO] Clearing Nginx cache...\nrm: cannot remove '/var/cache/nginx/*': Permission denied\n[ERROR] Command failed with exit code 13",
      executedBy: "operator@infra.com",
      executedAt: "2026-06-25T18:45:00",
      executionTimeMs: 410
    }
  ];

  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [logs, setLogs] = useState<ExecutionLog[]>(initialLogs);
  const [selectedLog, setSelectedLog] = useState<ExecutionLog | null>(initialLogs[0]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [activeMenu, setActiveMenu] = useState<'dashboard' | 'tasks' | 'logs'>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [user, setUser] = useState<{ name: string; email: string; token: string } | null>(null);


  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    setNewForm({
      name: task.name,
      description: task.description,
      command: task.command,
      cronExpression: task.cronExpression || '',
      taskStatus: task.taskStatus as 'ACTIVE' | 'INACTIVE'
    });
    setShowAddModal(true);
  };

  // 로컬 로그인 입력 상태
  const [loginEmail, setLoginEmail] = useState('admin@infra.com');
  const [loginPassword, setLoginPassword] = useState('password123');
  const [loginError, setLoginError] = useState('');

  const handleLocalLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword })
      });
      if (res.ok) {
        const data = await res.json(); // returns token, email, name, role
        localStorage.setItem('infra_jwt', data.token);
        setUser({ name: data.name, email: data.email, token: data.token });
        fetchData(data.token);
      } else {
        const errMsg = await res.text();
        setLoginError(errMsg || '로그인에 실패했습니다.');
      }
    } catch (err) {
      setLoginError('백엔드 서버와 통신할 수 없습니다.');
    }
  };

  // 신규 작업 등록 폼 상태
  const [newForm, setNewForm] = useState({
    name: '',
    description: '',
    command: '',
    cronExpression: '0 0 12 * * ?',
    taskStatus: 'ACTIVE' as 'ACTIVE' | 'INACTIVE'
  });

  // REST API 데이터 동기화 시도 (저장된 JWT 로드)
  useEffect(() => {
    const savedToken = localStorage.getItem('infra_jwt');
    if (savedToken) {
      fetchData(savedToken);
    }
  }, []);


  const fetchData = async (token: string) => {
    try {
      const taskRes = await fetch('/api/v1/tasks', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (taskRes.ok) {
        const data = await taskRes.json();
        setTasks(data);
      }

      const logRes = await fetch('/api/v1/logs', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (logRes.ok) {
        const data = await logRes.json();
        setLogs(data);
        if (data.length > 0) setSelectedLog(data[0]);
      }
    } catch (e) {
      console.warn("Backend API not reachable, falling back to mock UI.");
    }
  };

  // 백엔드 작업이 실행 중일 때(RUNNING) 실시간 폴링으로 상태 동기화
  useEffect(() => {
    const hasRunningTask = tasks.some(t => t.taskStatus === 'RUNNING');
    if (!hasRunningTask || !user?.token) return;

    const interval = setInterval(() => {
      fetchData(user.token);
    }, 1500);

    return () => clearInterval(interval);
  }, [tasks, user]);

  // 작업 수동 트리거 실행
  const handleExecuteTask = async (taskId: number) => {
    const targetTask = tasks.find(t => t.id === taskId);
    if (!targetTask) return;

    // UI에 즉시 상태 피드백 제공를 위해 RUNNING으로 변환
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, taskStatus: 'RUNNING' } : t));

    // 비동기 백엔드 호출
    if (user?.token) {
      try {
        await fetch(`/api/v1/tasks/${taskId}/execute`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${user.token}` }
        });
        // 즉시 상태 갱신 (폴링 시작 유도)
        fetchData(user.token);
      } catch (e) {
        console.error("API Call error");
      }
    } else {
      // 오프라인/개발 데모 모드일 때만 프론트 자체 타이머 동작
      setTimeout(() => {
        setTasks(prev => prev.map(t => t.id === taskId ? { ...t, taskStatus: 'ACTIVE' } : t));
        
        const newLog: ExecutionLog = {
          id: Date.now(),
          taskId,
          taskName: targetTask.name,
          executionStatus: 'SUCCESS',
          output: `[INFO] Manual trigger started...\nCommand: ${targetTask.command}\n[SUCCESS] Completed run at ${new Date().toLocaleTimeString()}\nExit code: 0\nOutput size: 254 bytes.`,
          executedBy: user?.email || "System",
          executedAt: new Date().toISOString(),
          executionTimeMs: 1100 + Math.floor(Math.random() * 2000)
        };

        setLogs(prev => [newLog, ...prev]);
        setSelectedLog(newLog);
      }, 2000);
    }
  };

  // 작업 삭제
  const handleDeleteTask = async (taskId: number) => {
    if (user?.token) {
      try {
        await fetch(`/api/v1/tasks/${taskId}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${user.token}` }
        });
      } catch (e) {
        console.error(e);
      }
    }
    setTasks(prev => prev.filter(t => t.id !== taskId));
  };

  // 작업 등록 및 수정 제출
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.name || !newForm.command) return;

    if (editingTask) {
      // 수정 모드
      const updatedTaskData = {
        ...editingTask,
        name: newForm.name,
        description: newForm.description,
        command: newForm.command,
        taskStatus: newForm.taskStatus as 'ACTIVE' | 'INACTIVE',
        cronExpression: newForm.cronExpression
      };

      if (user?.token) {
        try {
          const res = await fetch(`/api/v1/tasks/${editingTask.id}`, {
            method: 'PUT',
            headers: { 
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${user.token}` 
            },
            body: JSON.stringify(newForm)
          });
          if (res.ok) {
            const updated = await res.json();
            setTasks(prev => prev.map(t => t.id === editingTask.id ? updated : t));
          }
        } catch (e) {
          setTasks(prev => prev.map(t => t.id === editingTask.id ? updatedTaskData : t));
        }
      } else {
        setTasks(prev => prev.map(t => t.id === editingTask.id ? updatedTaskData : t));
      }
    } else {
      // 생성 모드
      const newTaskData = {
        id: Date.now(),
        name: newForm.name,
        description: newForm.description,
        command: newForm.command,
        taskStatus: newForm.taskStatus as 'ACTIVE' | 'INACTIVE',
        cronExpression: newForm.cronExpression,
        createdAt: new Date().toISOString()
      };

      if (user?.token) {
        try {
          const res = await fetch('/api/v1/tasks', {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${user.token}` 
            },
            body: JSON.stringify(newForm)
          });
          if (res.ok) {
            const created = await res.json();
            setTasks(prev => [created, ...prev]);
          }
        } catch (e) {
          setTasks(prev => [newTaskData, ...prev]);
        }
      } else {
        setTasks(prev => [newTaskData, ...prev]);
      }
    }

    setNewForm({
      name: '',
      description: '',
      command: '',
      cronExpression: '0 0 12 * * ?',
      taskStatus: 'ACTIVE'
    });
    setEditingTask(null);
    setShowAddModal(false);
  };

  const handleLogout = async () => {
    if (user?.token) {
      try {
        await fetch('/api/v1/auth/logout', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${user.token}` }
        });
      } catch (e) {
        console.warn("Backend logout endpoint not reachable.");
      }
    }
    localStorage.removeItem('infra_jwt');
    setUser(null);
  };




  if (!user) {
    return (
      <div className="min-h-screen text-slate-100 flex items-center justify-center p-6 bg-[#0b1329] relative overflow-hidden">
        {/* Glowing backgrounds */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl" />

        <div className="glass-card max-w-md w-full p-8 rounded-2xl border border-slate-800/80 shadow-2xl relative z-10 flex flex-col items-center">
          <div className="p-3.5 bg-sky-600/20 text-sky-400 rounded-2xl border border-sky-500/30 mb-5 shadow-[0_0_20px_rgba(14,165,233,0.15)]">
            <Server className="h-8 w-8 animate-pulse" />
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-white text-center">Infra Task Manager</h1>
          <p className="text-xs text-slate-400 text-center mt-1.5 mb-8">인프라 유지보수 및 스크립트 실행 제어 대시보드</p>

          {/* 실제 백엔드 JWT 발급용 로그인 폼 */}
          <form onSubmit={handleLocalLogin} className="w-full space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">관리자 이메일</label>
              <input 
                type="email" 
                value={loginEmail}
                onChange={e => setLoginEmail(e.target.value)}
                required
                placeholder="admin@infra.com"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-550 focus:outline-none focus:border-sky-500 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">비밀번호</label>
              <input 
                type="password" 
                value={loginPassword}
                onChange={e => setLoginPassword(e.target.value)}
                required
                placeholder="비밀번호"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-550 focus:outline-none focus:border-sky-500 transition-colors"
              />
              <p className="text-[10px] text-slate-500 mt-1">로컬 개발용 비밀번호는 <code className="text-sky-400">password123</code> 입니다.</p>
            </div>

            {loginError && (
              <p className="text-xs text-rose-400 font-semibold mt-1">{loginError}</p>
            )}

            <button 
              type="submit"
              className="w-full py-2.5 px-4 bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-600 hover:to-indigo-600 text-white font-semibold rounded-xl text-sm transition-all shadow-lg shadow-sky-500/10 hover:shadow-sky-500/20"
            >
              로그인 (Real JWT 토큰 발급)
            </button>
          </form>



          <p className="text-[10px] text-slate-500 text-center mt-6">
            로그인 버튼 클릭 시 실제 백엔드의 <code className="text-slate-400">/api/v1/auth/login</code> API를 호출하여 데이터베이스 사용자 검증 및 대칭키 서명된 실제 JWT 토큰을 수신합니다.
          </p>
        </div>
      </div>
    );
  }


  return (
    <div className="min-h-screen text-slate-100 flex flex-col font-sans bg-[#0b1329]">
      {/* 네비게이션 헤더 */}
      <header className="border-b border-slate-800 bg-slate-950/80 sticky top-0 z-40 backdrop-blur-md px-6 py-4 flex justify-between items-center">
        <div className="flex items-center space-x-3">
          <button 
            onClick={() => setSidebarOpen(prev => !prev)}
            className="p-2.5 bg-sky-600/20 text-sky-400 rounded-xl border border-sky-500/30 shadow-[0_0_15px_rgba(14,165,233,0.15)] hover:bg-sky-600/30 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer"
            title="시스템 메뉴 열기/닫기"
          >
            <Server className="h-6 w-6 animate-pulse" />
          </button>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              Infra Task Manager
              <span className="text-xs px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full font-normal">v1.0 Beta</span>
            </h1>
            <p className="text-xs text-slate-400">인프라 유지보수 및 스케줄 쉘 스크립트 실행 관리 대시보드</p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          {user && (
            <div className="flex items-center bg-slate-900 border border-slate-800 rounded-full py-1.5 pl-3 pr-4 space-x-3">
              <div className="h-7 w-7 rounded-full bg-gradient-to-tr from-sky-400 to-indigo-500 flex items-center justify-center font-bold text-white text-xs shadow-md">
                {user.name.charAt(0)}
              </div>
              <div className="text-left">
                <p className="text-xs font-semibold text-white">{user.name}</p>
                <p className="text-[10px] text-slate-400 leading-tight">{user.email}</p>
              </div>
              <button 
                onClick={handleLogout}
                className="text-slate-400 hover:text-rose-400 transition-colors p-1"
                title="로그아웃"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* 사이드바 + 메인 콘텐츠 영역 */}
      <div className="flex flex-1 overflow-hidden">
        {/* 좌측 사이드바 네비게이션 */}
        <aside className={`bg-slate-950/40 border-slate-800/80 flex flex-col justify-between flex-shrink-0 transition-all duration-300 ease-in-out ${
          sidebarOpen ? 'w-64 p-4 border-r opacity-100' : 'w-0 p-0 border-r-0 opacity-0 overflow-hidden'
        }`}>
          <div className="space-y-6">
            <div className="px-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
              시스템 메뉴
            </div>
            <nav className="space-y-1.5">
              <button
                onClick={() => setActiveMenu('dashboard')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all border ${
                  activeMenu === 'dashboard'
                    ? 'bg-sky-500/10 border-sky-500/30 text-sky-400 shadow-[0_0_15px_rgba(14,165,233,0.1)]'
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                <LayoutDashboard className="h-4.5 w-4.5" />
                종합 대시보드
              </button>
              <button
                onClick={() => setActiveMenu('tasks')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all border ${
                  activeMenu === 'tasks'
                    ? 'bg-sky-500/10 border-sky-500/30 text-sky-400 shadow-[0_0_15px_rgba(14,165,233,0.1)]'
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                <Settings className="h-4.5 w-4.5" />
                유지보수 작업 설정
              </button>
              <button
                onClick={() => setActiveMenu('logs')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all border ${
                  activeMenu === 'logs'
                    ? 'bg-sky-500/10 border-sky-500/30 text-sky-400 shadow-[0_0_15px_rgba(14,165,233,0.1)]'
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                <Terminal className="h-4.5 w-4.5" />
                실행 로그 및 콘솔
              </button>
            </nav>
          </div>

          {/* 사이드바 하단 상태 정보 */}
          <div className="p-4 bg-slate-900/30 rounded-2xl border border-slate-800/80 text-xs text-slate-500 space-y-2">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
              <span className="font-semibold text-slate-400">시스템 온라인</span>
            </div>
            <p className="leading-relaxed">API 서버 및 DB, Redis 백그라운드 스케줄러가 활성화 상태입니다.</p>
          </div>
        </aside>

        {/* 우측 메인 콘텐츠 스크롤 영역 */}
        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* 1. 종합 대시보드 뷰 */}
          {activeMenu === 'dashboard' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <LayoutDashboard className="h-5.5 w-5.5 text-sky-400" />
                    종합 대시보드 (Dashboard)
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">시스템 상태 요약 및 간편 실행 요약을 한눈에 모니터링합니다.</p>
                </div>
              </div>

              {/* 통계 카드 */}
              <section className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="glass-card p-5 rounded-2xl flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">전체 등록 작업</p>
                    <h3 className="text-2xl font-bold mt-1 text-white">{tasks.length}개</h3>
                  </div>
                  <div className="p-3 bg-slate-800/80 rounded-xl text-slate-400 border border-slate-700/50">
                    <Server className="h-5 w-5" />
                  </div>
                </div>
                
                <div className="glass-card p-5 rounded-2xl flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">현재 실행 중</p>
                    <h3 className="text-2xl font-bold mt-1 text-sky-400">
                      {tasks.filter(t => t.taskStatus === 'RUNNING').length}개
                    </h3>
                  </div>
                  <div className="p-3 bg-sky-500/10 rounded-xl text-sky-400 border border-sky-500/20">
                    <RefreshCw className={`h-5 w-5 ${tasks.some(t => t.taskStatus === 'RUNNING') ? 'animate-spin' : ''}`} />
                  </div>
                </div>

                <div className="glass-card p-5 rounded-2xl flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">최근 실행 성공</p>
                    <h3 className="text-2xl font-bold mt-1 text-emerald-400">
                      {logs.filter(l => l.executionStatus === 'SUCCESS').length}건
                    </h3>
                  </div>
                  <div className="p-3 bg-emerald-500/10 rounded-xl text-emerald-400 border border-emerald-500/20">
                    <CheckCircle className="h-5 w-5" />
                  </div>
                </div>

                <div className="glass-card p-5 rounded-2xl flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">최근 실행 실패</p>
                    <h3 className="text-2xl font-bold mt-1 text-rose-400">
                      {logs.filter(l => l.executionStatus === 'FAILED').length}건
                    </h3>
                  </div>
                  <div className="p-3 bg-rose-500/10 rounded-xl text-rose-400 border border-rose-500/20">
                    <XCircle className="h-5 w-5" />
                  </div>
                </div>
              </section>

              {/* 하위 2열 위젯 구성 */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* 빠른 실행 위젯 (좌: 7/12) */}
                <div className="lg:col-span-7 glass-card p-6 rounded-2xl space-y-4">
                  <div className="flex justify-between items-center">
                    <div>
                      <h3 className="text-base font-bold text-white flex items-center gap-2">
                        <Play className="h-4.5 w-4.5 text-sky-400" />
                        빠른 작업 실행 (Quick Trigger)
                      </h3>
                      <p className="text-xs text-slate-400 mt-1">대기 중인 활성 작업을 원클릭으로 즉시 실행할 수 있습니다.</p>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-800/80">
                    {tasks.filter(t => t.taskStatus !== 'INACTIVE').length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-500">현재 활성화된 빠른 실행 작업이 없습니다.</div>
                    ) : (
                      tasks.filter(t => t.taskStatus !== 'INACTIVE').map(task => (
                        <div key={task.id} className="py-4 flex justify-between items-center first:pt-0 last:pb-0">
                          <div className="space-y-1 truncate pr-4">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-200">{task.name}</span>
                              {task.taskStatus === 'RUNNING' && (
                                <span className="px-1.5 py-0.5 bg-sky-500/10 text-sky-400 text-[9px] rounded font-semibold border border-sky-500/20 flex items-center gap-1">
                                  <RefreshCw className="h-2 w-2 animate-spin" /> RUNNING
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 truncate">{task.description}</p>
                          </div>
                          
                          <button 
                            onClick={() => handleExecuteTask(task.id)}
                            disabled={task.taskStatus === 'RUNNING'}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-all ${
                              task.taskStatus === 'RUNNING'
                                ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                                : 'bg-sky-500/10 border-sky-500/20 text-sky-400 hover:bg-sky-500/20'
                            }`}
                          >
                            <Play className="h-3 w-3 fill-current" />
                            실행
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* 최근 활동 로그 피드 (우: 5/12) */}
                <div className="lg:col-span-5 glass-card p-6 rounded-2xl space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <Clock className="h-4.5 w-4.5 text-indigo-400" />
                      최근 활동 피드
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">시스템에서 최근 실행한 이력 5건을 요약 표시합니다.</p>
                  </div>

                  <div className="space-y-3">
                    {logs.slice(0, 5).length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-500">실행된 기록이 존재하지 않습니다.</div>
                    ) : (
                      logs.slice(0, 5).map(log => (
                        <button
                          key={log.id}
                          onClick={() => {
                            setSelectedLog(log);
                            setActiveMenu('logs');
                          }}
                          className="w-full text-left p-3 bg-slate-900/40 border border-slate-800/80 rounded-xl flex items-center justify-between hover:bg-slate-800/40 hover:border-slate-700/80 transition-all group"
                        >
                          <div className="space-y-1 truncate pr-2">
                            <p className="text-xs font-bold text-slate-200 group-hover:text-sky-400 transition-colors truncate">{log.taskName}</p>
                            <p className="text-[10px] text-slate-500 flex items-center gap-1">
                              <span>{log.executedBy}</span>
                              <span>•</span>
                              <span>{log.executionTimeMs}ms</span>
                            </p>
                          </div>

                          <div className="flex flex-col items-end space-y-1 flex-shrink-0">
                            {log.executionStatus === 'SUCCESS' ? (
                              <span className="px-1.5 py-0.5 bg-emerald-500/10 text-emerald-400 text-[9px] rounded font-semibold border border-emerald-500/20">SUCCESS</span>
                            ) : (
                              <span className="px-1.5 py-0.5 bg-rose-500/10 text-rose-400 text-[9px] rounded font-semibold border border-rose-500/20">FAILED</span>
                            )}
                            <span className="text-[8px] text-slate-500">{new Date(log.executedAt).toLocaleTimeString()}</span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. 유지보수 작업 설정 뷰 */}
          {activeMenu === 'tasks' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Settings className="h-5.5 w-5.5 text-sky-400" />
                    유지보수 작업 설정 (Tasks Configuration)
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">인프라 관리 스크립트 및 주기(Cron) 설정을 신규 등록하거나 수정합니다.</p>
                </div>
                <button 
                  onClick={() => {
                    setEditingTask(null);
                    setNewForm({
                      name: '',
                      description: '',
                      command: '',
                      cronExpression: '0 0 12 * * ?',
                      taskStatus: 'ACTIVE'
                    });
                    setShowAddModal(true);
                  }}
                  className="px-4 py-2 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md shadow-sky-500/10 hover:shadow-sky-500/20"
                >
                  <Plus className="h-4 w-4" />
                  작업 추가
                </button>
              </div>

              {/* 작업 리스트 Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {tasks.map(task => (
                  <div key={task.id} className="glass-card p-5 rounded-2xl flex flex-col justify-between relative overflow-hidden group border border-slate-800 hover:border-slate-700/80 transition-all min-h-[190px]">
                    {/* 실행 중일 때 상단 로딩 바 */}
                    {task.taskStatus === 'RUNNING' && (
                      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-sky-400 via-indigo-500 to-sky-400 bg-[length:200%_auto] animate-shimmer" />
                    )}

                    <div className="space-y-3">
                      <div className="flex justify-between items-start">
                        <div className="space-y-1">
                          <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                            {task.name}
                            {task.taskStatus === 'RUNNING' ? (
                              <span className="px-2 py-0.5 bg-sky-500/10 text-sky-400 text-[10px] rounded-md font-semibold border border-sky-500/20 flex items-center gap-1">
                                <RefreshCw className="h-2.5 w-2.5 animate-spin" /> RUNNING
                              </span>
                            ) : task.taskStatus === 'ACTIVE' ? (
                              <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-[10px] rounded-md font-semibold border border-emerald-500/20">ACTIVE</span>
                            ) : (
                              <span className="px-2 py-0.5 bg-slate-800 text-slate-400 text-[10px] rounded-md font-semibold border border-slate-700">INACTIVE</span>
                            )}
                          </h3>
                          <p className="text-xs text-slate-400">{task.description}</p>
                        </div>

                        {/* 작업 카드 우상단 액션 버튼 */}
                        <div className="flex items-center space-x-1 flex-shrink-0">
                          <button 
                            onClick={() => handleExecuteTask(task.id)}
                            disabled={task.taskStatus === 'RUNNING'}
                            className={`p-2 rounded-lg border transition-all ${
                              task.taskStatus === 'RUNNING' 
                                ? 'bg-slate-800/80 border-slate-700 text-slate-500 cursor-not-allowed'
                                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20'
                            }`}
                            title="즉시 실행"
                          >
                            <Play className="h-4 w-4 fill-current" />
                          </button>
                          <button 
                            onClick={() => handleEditTask(task)}
                            disabled={task.taskStatus === 'RUNNING'}
                            className="p-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 hover:bg-amber-500/20 rounded-lg transition-all"
                            title="수정"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button 
                            onClick={() => handleDeleteTask(task.id)}
                            className="p-2 bg-rose-500/10 border border-rose-500/20 text-rose-400 hover:bg-rose-500/20 rounded-lg transition-all"
                            title="삭제"
                          >
                            <Trash className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* 명령어 콘솔창 스타일 표시 */}
                      <div className="bg-slate-950/80 rounded-xl p-3 border border-slate-800/80 font-mono text-xs text-sky-400 flex items-center justify-between">
                        <span className="truncate pr-4">$ {task.command}</span>
                        <Terminal className="h-4 w-4 text-slate-600 flex-shrink-0" />
                      </div>
                    </div>

                    <div className="flex items-center text-[11px] text-slate-400 space-x-4 pt-3 border-t border-slate-800/50 mt-3">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" /> Cron: <strong className="text-slate-300">{task.cronExpression}</strong>
                      </span>
                      <span>•</span>
                      <span>등록일: {new Date(task.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. 실행 로그 및 콘솔 뷰 */}
          {activeMenu === 'logs' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Terminal className="h-5.5 w-5.5 text-indigo-400" />
                  실행 로그 및 콘솔 (Terminal Logs)
                </h2>
                <p className="text-xs text-slate-400 mt-1">스크립트가 실행된 원시 터미널 출력(STDOUT) 결과 및 에러 내역을 상세 확인합니다.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* 좌측: 로그 목록 (4/12) */}
                <div className="lg:col-span-4 glass-card rounded-2xl overflow-hidden border border-slate-800 flex flex-col">
                  <div className="p-4 border-b border-slate-800 bg-slate-900/40 flex justify-between items-center">
                    <span className="text-xs font-semibold text-slate-300">실행 이력 리스트</span>
                    <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded-full text-slate-400">전체 {logs.length}건</span>
                  </div>

                  <div className="divide-y divide-slate-800 max-h-[500px] overflow-y-auto">
                    {logs.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-500">실행 기록이 없습니다.</div>
                    ) : (
                      logs.map(log => (
                        <button 
                          key={log.id} 
                          onClick={() => setSelectedLog(log)}
                          className={`w-full text-left p-3.5 flex justify-between items-center transition-colors hover:bg-slate-800/40 ${
                            selectedLog?.id === log.id ? 'bg-slate-800/60 border-l-2 border-sky-500' : ''
                          }`}
                        >
                          <div className="space-y-1 truncate pr-2">
                            <p className="text-xs font-bold text-slate-200 truncate">{log.taskName}</p>
                            <p className="text-[10px] text-slate-400 flex items-center gap-1.5">
                              <span>{log.executedBy}</span>
                              <span>•</span>
                              <span>{log.executionTimeMs}ms 소요</span>
                            </p>
                          </div>

                          <div className="flex flex-col items-end space-y-1 flex-shrink-0">
                            {log.executionStatus === 'SUCCESS' ? (
                              <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-[10px] rounded-md font-semibold border border-emerald-500/20">SUCCESS</span>
                            ) : (
                              <span className="px-2 py-0.5 bg-rose-500/10 text-rose-400 text-[10px] rounded-md font-semibold border border-rose-500/20">FAILED</span>
                            )}
                            <span className="text-[9px] text-slate-500">{new Date(log.executedAt).toLocaleTimeString()}</span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                {/* 우측: 콘솔창 (8/12) */}
                <div className="lg:col-span-8 space-y-4">
                  {selectedLog ? (
                    <div className="bg-slate-950 rounded-2xl border border-slate-800/80 overflow-hidden shadow-2xl flex flex-col font-mono min-h-[500px]">
                      {/* 터미널 헤더 */}
                      <div className="bg-slate-900 px-4 py-3.5 border-b border-slate-800/80 flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="w-3 h-3 rounded-full bg-rose-500 block" />
                          <span className="w-3 h-3 rounded-full bg-amber-500 block" />
                          <span className="w-3 h-3 rounded-full bg-emerald-500 block" />
                          <span className="text-xs text-slate-400 font-semibold pl-2 truncate max-w-[300px]">
                            terminal_log_{selectedLog.id}.sh
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-slate-400">실행 시간: {new Date(selectedLog.executedAt).toLocaleString()}</span>
                          <span className="text-[10px] text-indigo-400 font-bold bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">STDOUT / STDERR</span>
                        </div>
                      </div>
                      {/* 터미널 본문 */}
                      <pre className="p-5 text-xs text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed min-h-[450px] max-h-[600px] overflow-y-auto bg-slate-950">
                        {selectedLog.output || "출력 로그가 비어 있습니다."}
                      </pre>
                    </div>
                  ) : (
                    <div className="bg-slate-950/40 border border-dashed border-slate-800 rounded-2xl p-16 text-center text-slate-500 text-xs min-h-[500px] flex flex-col items-center justify-center space-y-3">
                      <Terminal className="h-8 w-8 text-slate-700 animate-pulse" />
                      <p>실행 로그 리스트에서 이력을 선택하면 터미널 콘솔 로그가 실시간으로 여기에 렌더링됩니다.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* 작업 추가/수정 모달 (Modal) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl animate-in fade-in-50 zoom-in-95 duration-200">
            <div className="p-5 border-b border-slate-800 flex justify-between items-center">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Server className="h-5 w-5 text-sky-400" />
                {editingTask ? '인프라 유지보수 작업 수정' : '신규 인프라 유지보수 작업 등록'}
              </h3>
              <button 
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">작업명</label>
                <input 
                  type="text" 
                  value={newForm.name}
                  onChange={e => setNewForm(prev => ({ ...prev, name: e.target.value }))}
                  required
                  placeholder="예: Docker 이미지 대형 용량 캐시 정리"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-550 focus:outline-none focus:border-sky-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">작업 설명</label>
                <textarea 
                  value={newForm.description}
                  onChange={e => setNewForm(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="본 작업의 실행 목적 및 상세 내용을 입력하세요."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-550 focus:outline-none focus:border-sky-500 transition-colors h-20 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">실행할 쉘 명령어 (Shell Command)</label>
                <input 
                  type="text" 
                  value={newForm.command}
                  onChange={e => setNewForm(prev => ({ ...prev, command: e.target.value }))}
                  required
                  placeholder="예: docker rmi $(docker images -f 'dangling=true' -q)"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-550 focus:outline-none focus:border-sky-500 font-mono transition-colors"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">스케줄 주기 (Cron Expression)</label>
                  <input 
                     type="text" 
                     value={newForm.cronExpression}
                     onChange={e => setNewForm(prev => ({ ...prev, cronExpression: e.target.value }))}
                     placeholder="예: 0 0 12 * * ?"
                     className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-sky-500 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">초기 활성화 상태</label>
                  <select 
                    value={newForm.taskStatus}
                    onChange={e => setNewForm(prev => ({ ...prev, taskStatus: e.target.value as 'ACTIVE' | 'INACTIVE' }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-sky-500 transition-colors"
                  >
                    <option value="ACTIVE">활성 (ACTIVE)</option>
                    <option value="INACTIVE">비활성 (INACTIVE)</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 flex justify-end space-x-3">
                <button 
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition-colors"
                >
                  취소
                </button>
                <button 
                  type="submit"
                  className="px-4 py-2 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-xs font-semibold transition-colors"
                >
                  {editingTask ? '작업 수정하기' : '작업 등록하기'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 푸터 */}
      <footer className="border-t border-slate-800 py-6 text-center text-slate-500 text-xs mt-auto flex-shrink-0 bg-slate-950/40">
        <p>© 2026 Infra Task Manager. All rights reserved. 설계에 맞춰 스프링 부트 백엔드 포트(8080)와 프론트엔드 포트(5173) 프록시가 연동됩니다.</p>
      </footer>
    </div>
  );
}
