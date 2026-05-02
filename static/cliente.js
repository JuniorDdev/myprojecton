let produtoSelecionado = null;
let carrinho = [];

function dinheiro(valor) {
    return `R$ ${Number(valor).toFixed(2)}`;
}

async function carregarProdutos() {
    const catalogo = document.getElementById("catalogo");
    if (!catalogo) return;

    try {
        const response = await fetch("/api/produtos");
        const produtos = await response.json();
        exibirProdutos(produtos);
    } catch (error) {
        catalogo.innerHTML = "<p>Erro ao carregar produtos.</p>";
        console.error(error);
    }
}

function exibirProdutos(produtos) {
    const catalogo = document.getElementById("catalogo");
    catalogo.innerHTML = "";

    produtos.forEach(produto => {
        const imagem = produto.imagem_url
            ? `<img src="${produto.imagem_url}" alt="${produto.nome}">`
            : "🍔";

        const estoqueStatus = produto.estoque > 0
            ? `<div class="produto-estoque">Estoque: ${produto.estoque}</div>`
            : `<div class="produto-estoque baixo">Indisponível</div>`;

        const card = document.createElement("div");
        card.className = "produto-card";
        card.innerHTML = `
            <div class="produto-imagem">${imagem}</div>
            <div class="produto-info">
                <div class="produto-nome">${produto.nome}</div>
                <div class="produto-descricao">${produto.descricao || "Sem descrição"}</div>
                <div class="produto-preco">${dinheiro(produto.preco)}</div>
                ${estoqueStatus}
                <button ${produto.estoque === 0 ? "disabled" : ""} onclick="abrirModal(${produto.id}, '${produto.nome.replaceAll("'", "\\'")}', ${produto.estoque})">
                    Adicionar
                </button>
            </div>
        `;
        catalogo.appendChild(card);
    });
}

function abrirModal(id, nome, estoque) {
    produtoSelecionado = { id, nome, estoque };
    document.getElementById("modalProdutoNome").innerText = nome;
    document.getElementById("modalQuantidade").value = 1;
    document.getElementById("modalQuantidade").max = estoque;
    document.getElementById("modalObservacoes").value = "";
    document.getElementById("modalProduto").style.display = "flex";
}

function fecharModal() {
    const modal = document.getElementById("modalProduto") || document.getElementById("modalDetalhes");
    if (modal) modal.style.display = "none";
    produtoSelecionado = null;
}

async function adicionarAoCarrinho() {
    const quantidade = parseInt(document.getElementById("modalQuantidade").value);
    const observacoes = document.getElementById("modalObservacoes").value.trim();

    if (!produtoSelecionado || quantidade < 1) return;

    if (quantidade > produtoSelecionado.estoque) {
        alert(`Estoque insuficiente. Disponível: ${produtoSelecionado.estoque}`);
        return;
    }

    const response = await fetch("/api/produtos");
    const produtos = await response.json();
    const produto = produtos.find(p => p.id === produtoSelecionado.id);

    const itemExistente = carrinho.find(item => item.id === produto.id && item.obs === observacoes);
    if (itemExistente) {
        const novaQtd = itemExistente.quantidade + quantidade;
        if (novaQtd > produto.estoque) {
            alert(`Estoque insuficiente. Disponível: ${produto.estoque}`);
            return;
        }
        itemExistente.quantidade = novaQtd;
    } else {
        carrinho.push({
            id: produto.id,
            nome: produto.nome,
            preco: produto.preco,
            quantidade,
            obs: observacoes
        });
    }

    atualizarCarrinho();
    fecharModal();
}

function removerDoCarrinho(index) {
    carrinho.splice(index, 1);
    atualizarCarrinho();
}

function alterarQuantidade(index, delta) {
    const novaQuantidade = carrinho[index].quantidade + delta;
    if (novaQuantidade < 1) {
        removerDoCarrinho(index);
        return;
    }
    carrinho[index].quantidade = novaQuantidade;
    atualizarCarrinho();
}

function atualizarCarrinho() {
    const div = document.getElementById("carrinho-itens");
    if (!div) return;

    const subtotal = carrinho.reduce((sum, item) => sum + item.preco * item.quantidade, 0);
    const taxaEntrega = Number(window.TAXA_ENTREGA || 5);
    const total = subtotal + taxaEntrega;

    if (carrinho.length === 0) {
        div.innerHTML = '<div class="carrinho-vazio">Seu carrinho está vazio</div>';
        return;
    }

    let html = "";
    carrinho.forEach((item, index) => {
        html += `
            <div class="carrinho-item">
                <div class="carrinho-item-info">
                    <strong>${item.nome}</strong>
                    <span>${dinheiro(item.preco * item.quantidade)}</span>
                </div>
                <div class="carrinho-item-controles">
                    <button onclick="alterarQuantidade(${index}, -1)">-</button>
                    <span>${item.quantidade}</span>
                    <button onclick="alterarQuantidade(${index}, 1)">+</button>
                    <button onclick="removerDoCarrinho(${index})">Remover</button>
                </div>
                ${item.obs ? `<small>Obs: ${item.obs}</small>` : ""}
            </div>
        `;
    });

    html += `
        <div class="carrinho-total">
            <div>Subtotal: ${dinheiro(subtotal)}</div>
            <div>Taxa entrega: ${dinheiro(taxaEntrega)}</div>
            <div>Total: ${dinheiro(total)}</div>
        </div>
        <button class="btn-finalizar" onclick="finalizarPedido()">Finalizar Pedido</button>
    `;

    div.innerHTML = html;
}

function finalizarPedido() {
    if (carrinho.length === 0) {
        alert("Adicione itens ao carrinho primeiro.");
        return;
    }
    sessionStorage.setItem("carrinho", JSON.stringify(carrinho));
    sessionStorage.setItem("subtotal", carrinho.reduce((sum, item) => sum + item.preco * item.quantidade, 0));
    window.location.href = "/checkout";
}

function carregarCheckout() {
    const form = document.getElementById("formPedido");
    if (!form) return;

    const carrinhoSalvo = sessionStorage.getItem("carrinho");
    const subtotalSalvo = sessionStorage.getItem("subtotal");

    if (!carrinhoSalvo) {
        window.location.href = "/";
        return;
    }

    carrinho = JSON.parse(carrinhoSalvo);
    const subtotal = Number(subtotalSalvo || 0);
    const taxaEntrega = Number(window.TAXA_ENTREGA || 5);
    const total = subtotal + taxaEntrega;

    document.getElementById("resumoItens").innerHTML = carrinho.map(item => `
        <div class="resumo-item">
            <span>${item.quantidade}x ${item.nome}</span>
            <span>${dinheiro(item.preco * item.quantidade)}</span>
        </div>
        ${item.obs ? `<small>Obs: ${item.obs}</small>` : ""}
    `).join("");

    document.getElementById("subtotal").innerText = dinheiro(subtotal);
    document.getElementById("taxaEntrega").innerText = dinheiro(taxaEntrega);
    document.getElementById("total").innerText = dinheiro(total);

    document.getElementById("formaPagamento").addEventListener("change", function () {
        const trocoGroup = document.getElementById("trocoGroup");
        trocoGroup.style.display = this.value === "dinheiro" ? "block" : "none";
    });

    form.addEventListener("submit", async function (e) {
        e.preventDefault();

        const formaPagamento = document.getElementById("formaPagamento").value;
        const troco = document.getElementById("trocoPara").value;

        if (formaPagamento === "dinheiro" && (!troco || Number(troco) <= total)) {
            alert("O valor do troco deve ser maior que o total.");
            return;
        }

        const btn = document.getElementById("btnConfirmar");
        btn.disabled = true;
        document.getElementById("loading").style.display = "block";

        const payload = {
            cliente_nome: document.getElementById("clienteNome").value.trim(),
            telefone: document.getElementById("telefone").value.trim(),
            endereco: document.getElementById("endereco").value.trim(),
            itens: carrinho.map(item => ({
                produto_id: item.id,
                quantidade: item.quantidade,
                observacoes: item.obs || ""
            })),
            subtotal,
            taxa_entrega: taxaEntrega,
            total,
            forma_pagamento: formaPagamento,
            troco_para: formaPagamento === "dinheiro" ? Number(troco) : null
        };

        try {
            const response = await fetch("/api/pedidos", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify(payload)
            });

            const result = await response.json();
            if (result.sucesso) {
                sessionStorage.removeItem("carrinho");
                sessionStorage.removeItem("subtotal");
                window.location.href = `/obrigado/${result.pedido_id}`;
            } else {
                alert(result.erro || "Erro ao processar pedido.");
                btn.disabled = false;
                document.getElementById("loading").style.display = "none";
            }
        } catch (error) {
            alert("Erro ao conectar com o servidor.");
            btn.disabled = false;
            document.getElementById("loading").style.display = "none";
        }
    });
}

carregarProdutos();
carregarCheckout();
