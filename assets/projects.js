// Para adicionar um projeto, inclua um objeto nesta lista.
// category: "jogos" | "apps" | "ferramentas"
const CATEGORIES = [
  { id: "todos", label: "Todos", icon: "✨" },
  { id: "jogos", label: "Jogos", icon: "🎮" },
  { id: "apps", label: "Apps", icon: "📱" },
  { id: "ferramentas", label: "Ferramentas", icon: "🛠️" },
];

const PROJECTS = [
  {
    title: "Restaurante Rush",
    emoji: "🍽️",
    category: "jogos",
    description:
      "Jogo de gerenciamento de restaurante: cozinhe, entregue pedidos, faça combos, cumpra missões e compre melhorias na loja.",
    url: "games/restaurante/",
    stack: ["HTML", "CSS", "JavaScript"],
    ai: ["Devin"],
    date: "2026-12",
    color: ["#ff9a3c", "#c2410c"],
  },
];
