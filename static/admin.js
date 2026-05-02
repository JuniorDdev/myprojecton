let pedidosAtuais = [];

function dinheiro(valor) {
    return `R$ ${Number(valor).toFixed(2)}`;
}

async function carregarMetricas() {
    if (!document.getElementById("faturamentoHoje")) return;

    try {
        const response = await fetch("/api/admin/relatorios/faturamento");
        const data = await response.json();

        document.getElementById("faturamentoHoje").innerText = dinheiro(data.faturamento_hoje);
        document.getElementById("faturamentoMes").innerText = dinheiro(data.faturamento_mes);
        document.getElementById("ticketMedio").innerText = dinheiro(data.ticket_medio);
        document.getElementById("totalPedidos").innerText = data.total_pedidos_hoje;

        const lista = document.getElementById("produtosMaisVendidos");
        if (lista) {
            lista.innerHTML = data.produtos_mais_vendidos.length
                ? data.produtos_mais_vendidos.map(p => `<li>${p.nome}: ${p.total} unidades</li>`).join("")
                : "<li>Nenhum produto vendido ainda.</li>";
        }
    } catch (error) {
        console.error("Erro ao carregar métricas:", error);
    }
}

async function carregarPedidos() {
    const tbody = document.getElementById("listaPedidos");
    if (!tbody) return;

    try {
        const response = await fetch("/api/admin/pedidos");
        pedidosAtuais = await response.json();
        aplicarFiltros();
    } catch (error) {
        tbody.innerHTML = '<tr><td colspan="7">Erro ao carregar pedidos.</td></tr>';
    }
}

function aplicarFiltros() {
    const tbody = document.getElementById("listaPedidos");
    if (!tbody) return;

    const filtroStatus = document.getElementById("filtroStatus")?.value || "";
    const filtroBusca = (document.getElementById("filtroBusca")?.value || "").toLowerCase();

    let pedidos = [...pedidosAtuais];

    if (filtroStatus) pedidos = pedidos.filter(p => p.status === filtroStatus);
    if (filtroBusca) {
        pedidos = pedidos.filter(p =>
            p.numero.toLowerCase().includes(filtroBusca) ||
            p.cliente_nome.toLowerCase().includes(filtroBusca)
        );
    }

    exibirPedidos(pedidos);
}

function exibirPedidos(pedidos) {
    const tbody = document.getElementById("listaPedidos");

    if (pedidos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:20px;">Nenhum pedido encontrado ainda.</td></tr>';
        return;
    }

    const statusMap = {
        novo: "🟡 Novo",
        preparo: "🔵 Em preparo",
        saida: "🟢 Saiu para entrega",
        entregue: "⚫ Entregue",
        cancelado: "🔴 Cancelado"
    };

    tbody.innerHTML = pedidos.map(pedido => `
        <tr>
            <td>#${pedido.numero}</td>
            <td>${pedido.cliente_nome}</td>
            <td>${pedido.endereco.substring(0, 50)}${pedido.endereco.length > 50 ? "..." : ""}</td>
            <td>${dinheiro(pedido.valor_total)}</td>
            <td>${pedido.forma_pagamento}</td>
            <td><span class="status-badge status-${pedido.status}">${statusMap[pedido.status] || pedido.status}</span></td>
            <td>
                <button onclick="verDetalhes(${pedido.id})">Detalhes</button>
                ${pedido.status === "novo" ? `<button onclick="mudarStatus(${pedido.id}, 'preparo')">Iniciar</button>` : ""}
                ${pedido.status === "preparo" ? `<button onclick="mudarStatus(${pedido.id}, 'saida')">Saiu</button>` : ""}
                ${pedido.status === "saida" ? `<button onclick="mudarStatus(${pedido.id}, 'entregue')">Entregue</button>` : ""}
                ${!["entregue", "cancelado"].includes(pedido.status) ? `<button onclick="mudarStatus(${pedido.id}, 'cancelado')">Cancelar</button>` : ""}
            </td>
        </tr>
    `).join("");
}

async function mudarStatus(pedidoId, status) {
    if (!confirm(`Alterar status para "${status}"?`)) return;

    const response = await fetch(`/api/admin/pedidos/${pedidoId}/status`, {
        method: "PUT",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({status})
    });

    if (response.ok) {
        carregarPedidos();
        carregarMetricas();
    } else {
        const erro = await response.json();
        alert(erro.erro || "Erro ao alterar status.");
    }
}

function verDetalhes(pedidoId) {
    const pedido = pedidosAtuais.find(p => p.id === pedidoId);
    if (!pedido) return;

    const htmlItens = pedido.itens.map(item => `
        <div class="carrinho-item">
            <strong>${item.quantidade}x ${item.produto_nome}</strong>
            <div>${dinheiro(item.subtotal)}</div>
            ${item.observacoes ? `<small>Obs: ${item.observacoes}</small>` : ""}
        </div>
    `).join("");

    document.getElementById("detalhesConteudo").innerHTML = `
        <p><strong>Pedido:</strong> #${pedido.numero}</p>
        <p><strong>Cliente:</strong> ${pedido.cliente_nome}</p>
        <p><strong>Telefone:</strong> ${pedido.telefone || "Não informado"}</p>
        <p><strong>Endereço:</strong> ${pedido.endereco}</p>
        <p><strong>Pagamento:</strong> ${pedido.forma_pagamento}</p>
        <p><strong>Status:</strong> ${pedido.status}</p>
        <hr><h4>Itens</h4>${htmlItens}
        <hr><p><strong>Total:</strong> ${dinheiro(pedido.valor_total)}</p>
    `;

    document.getElementById("modalDetalhes").style.display = "flex";
}

function fecharModal() {
    const modal = document.getElementById("modalDetalhes");
    if (modal) modal.style.display = "none";
}

const filtroStatus = document.getElementById("filtroStatus");
const filtroBusca = document.getElementById("filtroBusca");
if (filtroStatus) filtroStatus.addEventListener("change", aplicarFiltros);
if (filtroBusca) filtroBusca.addEventListener("input", aplicarFiltros);

const formProduto = document.getElementById("formProduto");
if (formProduto) {
    formProduto.addEventListener("submit", async function (e) {
        e.preventDefault();

        const id = document.getElementById("produtoId").value;
        const payload = {
            nome: document.getElementById("nome").value,
            descricao: document.getElementById("descricao").value,
            preco: Number(document.getElementById("preco").value),
            categoria: document.getElementById("categoria").value,
            estoque: Number(document.getElementById("estoque").value),
            imagem_url: document.getElementById("imagemUrl").value,
            ativo: document.getElementById("ativo").checked
        };

        const url = id ? `/api/admin/produtos/${id}` : "/api/admin/produtos";
        const method = id ? "PUT" : "POST";

        const response = await fetch(url, {
            method,
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            window.location.reload();
        } else {
            alert("Erro ao salvar produto.");
        }
    });
}

function editarProduto(produto) {
    document.getElementById("produtoId").value = produto.id;
    document.getElementById("nome").value = produto.nome;
    document.getElementById("descricao").value = produto.descricao || "";
    document.getElementById("preco").value = produto.preco;
    document.getElementById("categoria").value = produto.categoria || "";
    document.getElementById("estoque").value = produto.estoque;
    document.getElementById("imagemUrl").value = produto.imagem_url || "";
    document.getElementById("ativo").checked = produto.ativo;
    window.scrollTo({top: 0, behavior: "smooth"});
}

function limparFormulario() {
    document.getElementById("formProduto").reset();
    document.getElementById("produtoId").value = "";
    document.getElementById("ativo").checked = true;
}

async function deletarProduto(id) {
    if (!confirm("Deseja desativar este produto?")) return;

    const response = await fetch(`/api/admin/produtos/${id}`, {method: "DELETE"});
    if (response.ok) window.location.reload();
    else alert("Erro ao desativar produto.");
}

carregarMetricas();
carregarPedidos();

if (document.getElementById("listaPedidos")) {
    setInterval(() => {
        carregarPedidos();
        carregarMetricas();
    }, 15000);
}
