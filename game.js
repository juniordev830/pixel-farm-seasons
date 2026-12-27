"use strict";
const KEY = "pixel-farm-seasons-v1";
const names = ["🌸 Primavera", "☀️ Verão", "🍂 Outono", "❄️ Inverno"];
const empty = () => ({ growth: 0, watered: false, planted: false });
const initial = () => ({ day: 1, coins: 20, harvest: 0, selected: 0, plots: Array.from({ length: 16 }, empty) });
const nonnegative = value => Number.isSafeInteger(value) && value >= 0;

function validProgress(s) {
  return s && typeof s === "object" && !Array.isArray(s) &&
    nonnegative(s.day) && s.day > 0 && nonnegative(s.coins) && nonnegative(s.harvest) &&
    Array.isArray(s.plots) && s.plots.length === 16 && s.plots.every(p =>
      p && typeof p === "object" && !Array.isArray(p) &&
      typeof p.planted === "boolean" && typeof p.watered === "boolean" &&
      Number.isInteger(p.growth) && p.growth >= 0 && p.growth <= 2 &&
      (p.planted || (p.growth === 0 && !p.watered)) &&
      (p.growth !== 2 || !p.watered));
}

const el = id => document.getElementById(id);
const note = text => { el("message").textContent = text; };
let storedRaw;
let damaged = false;
let unreadable = false;
let selectionRepair = false;
function loadState() {
  try {
    storedRaw = localStorage.getItem(KEY);
  } catch {
    unreadable = true;
    return initial();
  }
  if (storedRaw === null) return initial();
  try {
    const saved = JSON.parse(storedRaw);
    if (!validProgress(saved)) throw new Error("invalid progress");
    // Selection is a UI preference; repair an absent or out-of-range value.
    if (!Number.isInteger(saved.selected) || saved.selected < 0 || saved.selected >= saved.plots.length) {
      saved.selected = 0;
      selectionRepair = true;
    }
    return saved;
  } catch {
    damaged = true;
    return initial();
  }
}

let state = loadState();

// Persist before changing the visible game. The previous raw snapshot is
// compared to detect progress already saved by another tab. This is not a
// multi-tab transaction; use one active tab to play.
function persist(candidate, replacing = false) {
  if (unreadable) {
    note("Armazenamento indisponível. Recarregue antes de jogar.");
    return false;
  }
  if (damaged && !replacing) {
    note("A partida salva está inválida. Reinicie somente se desejar substituí-la.");
    return false;
  }
  if (!validProgress(candidate)) {
    note("Limite de progresso atingido; a partida foi preservada.");
    return false;
  }
  const next = JSON.stringify(candidate);
  try {
    if (localStorage.getItem(KEY) !== storedRaw) {
      note("A partida mudou em outra aba. Recarregue a página.");
      return false;
    }
    localStorage.setItem(KEY, next);
  } catch {
    note("Não foi possível salvar. A última partida foi preservada.");
    return false;
  }
  storedRaw = next;
  state = candidate;
  damaged = false;
  return true;
}

function change(apply) {
  const candidate = JSON.parse(JSON.stringify(state));
  const message = apply(candidate);
  if (persist(candidate)) {
    render();
    note(message);
  }
}

// Keep the controls mounted when their state changes so keyboard focus survives.
const plotButtons = state.plots.map((_, i) => {
  const button = document.createElement("button");
  button.onclick = () => change(candidate => {
    candidate.selected = i;
    return "Terreno " + (i + 1) + " selecionado.";
  });
  return button;
});
el("farm").replaceChildren(...plotButtons);

function plotStatus(plot) {
  if (!plot.planted) return "vazio";
  if (plot.growth === 2) return "pronto para colher";
  return "plantado, " + plot.growth + " de 2 dias, " + (plot.watered ? "regado" : "precisa de água");
}

// A read-only overview explains the next-day outcome of the current watering
// state. It never changes progress, even if the forecast is displayed repeatedly.
function renderOverview(blocked) {
  if (blocked) {
    el("farm-overview").textContent = "Resumo da horta indisponível.";
    el("farm-forecast").textContent = "";
    return;
  }
  let emptyCount = 0, dry = 0, watered = 0, ready = 0, tomorrow = 0;
  for (const plot of state.plots) {
    if (!plot.planted) emptyCount++;
    else if (plot.growth === 2) ready++;
    else if (plot.watered) {
      watered++;
      if (plot.growth === 1) tomorrow++;
    } else dry++;
  }
  const count = (n, singular, plural) => n + " " + (n === 1 ? singular : plural);
  el("farm-overview").textContent = [
    count(emptyCount, "vazio", "vazios"),
    count(dry, "precisa de água", "precisam de água"),
    count(watered, "regado", "regados"),
    count(ready, "pronto", "prontos")
  ].join(" · ");
  el("farm-forecast").textContent = state.day === Number.MAX_SAFE_INTEGER
    ? "Limite de dias atingido."
    : "No próximo dia: " + count(tomorrow, "ficará pronto", "ficarão prontos") +
      " · " + count(dry, "não crescerá", "não crescerão") + " por falta de água.";
}

function render() {
  el("save-warning").hidden = !damaged && !unreadable;
  el("save-warning").textContent = unreadable
    ? "O armazenamento está indisponível. Recarregue antes de jogar."
    : "A partida salva está inválida. Ela foi preservada. Reiniciar substitui o salvamento anterior somente após confirmação.";
  const blocked = damaged || unreadable;
  for (const id of ["plant", "plant-all", "water", "water-all", "collect", "collect-all", "next"]) el(id).disabled = blocked;
  el("reset").disabled = unreadable;
  el("season").textContent = names[Math.floor((state.day - 1) / 7) % 4];
  el("day").textContent = "📅 Dia " + state.day;
  el("coins").textContent = "🪙 " + state.coins + " moedas";
  el("seeds").textContent = "🌱 Sementes: ilimitadas";
  el("harvest").textContent = "🧺 Colheitas: " + state.harvest;
  el("plot-status").textContent = blocked ? "Progresso indisponível." :
    "Terreno " + (state.selected + 1) + ": " + plotStatus(state.plots[state.selected]);
  renderOverview(blocked);
  state.plots.forEach((plot, i) => {
    const button = plotButtons[i];
    const selected = i === state.selected;
    button.disabled = blocked;
    button.className = "plot" + (selected ? " selected" : "") + (plot.watered ? " watered" : "");
    button.textContent = !plot.planted ? "🟫" : plot.growth === 2 ? "🥕" : plot.growth === 1 ? "🌿" : "🌱";
    button.setAttribute("aria-label", "Terreno " + (i + 1) + ", " + plotStatus(plot));
    button.setAttribute("aria-pressed", String(selected));
  });
}

el("plant").onclick = () => {
  if (state.plots[state.selected].planted) return note("Este terreno já tem uma planta.");
  if (state.coins < 2) return note("Você precisa de 2 moedas para plantar.");
  change(candidate => {
    candidate.coins -= 2;
    candidate.plots[candidate.selected] = { planted: true, growth: 0, watered: false };
    return "Semente plantada! Regue para crescer.";
  });
};
el("plant-all").onclick = () => {
  if (damaged || unreadable) return;
  const slots = state.plots.map((p, i) => p.planted ? -1 : i).filter(i => i !== -1);
  if (slots.length === 0) return note("Nenhum terreno vazio.");
  const count = Math.min(slots.length, Math.floor(state.coins / 2));
  if (count === 0) return note("Você precisa de 2 moedas para plantar.");
  change(candidate => {
    for (const i of slots.slice(0, count)) {
      candidate.plots[i] = { planted: true, growth: 0, watered: false };
    }
    candidate.coins -= count * 2;
    return (count === 1 ? "1 terreno plantado!" : count + " terrenos plantados!") +
      " -" + count * 2 + " moedas. Regue para crescer.";
  });
};
el("water").onclick = () => {
  const p = state.plots[state.selected];
  if (!p.planted) return note("Plante antes de regar.");
  if (p.growth === 2) return note("Sua planta está pronta para colher.");
  change(candidate => {
    candidate.plots[candidate.selected].watered = true;
    return "Terreno regado! Avance um dia.";
  });
};
const needsWater = p => p.planted && p.growth < 2 && !p.watered;
el("water-all").onclick = () => {
  if (damaged || unreadable) return;
  const count = state.plots.filter(needsWater).length;
  if (count === 0) return note("Nenhum terreno precisa de água.");
  change(candidate => {
    for (const p of candidate.plots) {
      if (needsWater(p)) p.watered = true;
    }
    return count === 1 ? "1 terreno regado! Avance um dia." :
      count + " terrenos regados! Avance um dia.";
  });
};
el("collect").onclick = () => {
  const p = state.plots[state.selected];
  if (!p.planted || p.growth < 2) return note("Esta planta ainda não está pronta.");
  change(candidate => {
    candidate.coins += 6;
    candidate.harvest++;
    candidate.plots[candidate.selected] = empty();
    return "Colheita concluída! +6 moedas.";
  });
};
el("collect-all").onclick = () => {
  if (damaged || unreadable) return;
  const count = state.plots.filter(p => p.planted && p.growth === 2).length;
  if (count === 0) return note("Nenhum terreno está pronto para colher.");
  change(candidate => {
    for (let i = 0; i < candidate.plots.length; i++) {
      const p = candidate.plots[i];
      if (p.planted && p.growth === 2) candidate.plots[i] = empty();
    }
    candidate.coins += count * 6;
    candidate.harvest += count;
    return (count === 1 ? "1 terreno colhido! " : count + " terrenos colhidos! ") + "+" + count * 6 + " moedas.";
  });
};
el("next").onclick = () => {
  change(candidate => {
    for (const p of candidate.plots) {
      if (p.planted && p.watered && p.growth < 2) p.growth++;
      p.watered = false;
    }
    candidate.day++;
    return "Um novo dia começou!";
  });
};
el("reset").onclick = () => {
  if (confirm("Reiniciar toda a fazenda? O salvamento anterior será substituído.") && persist(initial(), true)) {
    render();
    note("Fazenda reiniciada.");
  }
};
render();
if (!damaged && !unreadable) note("Selecione um terreno para começar!");
if (selectionRepair) persist(state);
