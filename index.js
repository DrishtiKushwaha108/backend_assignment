const express = require('express');
const fs = require('fs');
const yaml = require('js-yaml');

const app = express();
app.use(express.json());

const DB_FILE = 'workflows_db.json';
const WORKFLOW_FILE = 'workflow.yaml';

// 1. Load Workflow Definition
let workflow;
try {
    workflow = yaml.load(fs.readFileSync(WORKFLOW_FILE, 'utf8'));
} catch (e) {
    console.error("❌ Error: workflow.yaml not found!");
    process.exit(1);
}

// 2. Persistence Logic
let db_mock = {};
if (fs.existsSync(DB_FILE)) {
    db_mock = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    console.log("📂 State loaded from disk. Resuming operations...");
}

function saveToDisk() {
    fs.writeFileSync(DB_FILE, JSON.stringify(db_mock, null, 2));
}

// 3. Core Saga Logic
async function startWorkflow(userData) {
    // --- Idempotency Check ---
    // Agar wahi user pehle se process ho raha hai, toh purani ID hi wapas kar do
    const existing = Object.values(db_mock).find(w => w.data.user === userData.user && w.status === 'PENDING');
    if (existing) {
        console.log(`⚠️ [IDEMPOTENCY] User ${userData.user} already has a pending workflow: ${existing.id}`);
        return existing.id;
    }

    const instanceId = "WF_" + Math.random().toString(36).substring(7).toUpperCase();
    
    db_mock[instanceId] = {
        id: instanceId,
        status: 'PENDING',
        currentStep: 0,
        data: userData,
        history: [],
        createdAt: new Date().toISOString()
    };
    
    console.log(`\n🚀 [ORCHESTRATOR] Workflow Started! ID: ${instanceId}`);
    saveToDisk();
    executeStep(instanceId);
    return instanceId;
}

function executeStep(id) {
    const state = db_mock[id];
    if (!state || state.status !== 'PENDING') return;

    const step = workflow.steps[state.currentStep];

    // Success Path Completion
    if (!step) {
        state.status = 'COMPLETED';
        console.log(`\n✨ [FINAL] Workflow ${id} SUCCESSFULLY COMPLETED!`);
        saveToDisk();
        return;
    }

    console.log(`\n📡 [EVENT] Step: ${step.name} | Topic: ${step.trigger_topic}`);
    
    // Simulate Microservice Processing (Async)
    setTimeout(() => {
        // Business Rule: Credit Check fails if amount > 1000
        if (step.name === "CREDIT_CHECK" && state.data.amount > 1000) {
            handleFailure(id);
        } else {
            console.log(`✅ [RESPONSE] ${step.name} Success!`);
            state.history.push(step.name);
            state.currentStep++;
            saveToDisk();
            executeStep(id);
        }
    }, 2000);
}

function handleFailure(id) {
    const state = db_mock[id];
    console.log(`\n❌ [FAILURE] Credit Check Rejected for ${id} (Amount too high)`);
    console.log(`⚠️ [SAGA] Initiating Compensation (Rollback)...`);
    
    state.status = 'COMPENSATING';
    saveToDisk();
    
    // Rollback Logic
    const rollbackSteps = [...state.history];
    for (let i = rollbackSteps.length - 1; i >= 0; i--) {
        const lastStep = rollbackSteps[i];
        console.log(`🔄 [ROLLBACK] Undoing: ${lastStep}`);
        state.history.pop();
    }
    
    state.status = 'FAILED';
    saveToDisk();
    console.log(`\n🚫 [FINAL] Workflow ${id} ROLLED BACK & FAILED SAFELY.`);
}

// 4. API Endpoints
app.get('/', (req, res) => {
    res.send("<h1>🚀 FlowMaster Orchestrator is Running!</h1><p>Use POST /workflows to start a task.</p>");
});

app.post('/workflows', async (req, res) => {
    const { user, amount } = req.body;
    if (!user || amount === undefined) {
        return res.status(400).json({ error: "Missing 'user' or 'amount' in request body" });
    }
    
    const id = await startWorkflow({ user, amount });
    res.status(202).json({ 
        message: "Workflow initiated", 
        id: id,
        status_url: `http://localhost:3000/workflows/${id}`
    });
});

app.get('/workflows/:id', (req, res) => {
    const state = db_mock[req.params.id];
    if (!state) return res.status(404).json({ error: "Workflow ID not found" });
    res.json(state);
});

// 5. State Replay on Boot
// Agar server crash hua tha, toh pending workflows ko yahan se resume karo
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`\n✅ FlowMaster Server running on http://localhost:${PORT}`);
    
    // Resume any pending workflows after restart
    Object.keys(db_mock).forEach(id => {
        if (db_mock[id].status === 'PENDING') {
            console.log(`🔄 Resuming pending workflow: ${id}`);
            executeStep(id);
        }
    });
});
