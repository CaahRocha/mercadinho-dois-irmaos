# Mercadinho Dois Irmãos - Sistema PDV

Sistema de Ponto de Venda para mercadinhos.

## Requisitos

- **Node.js** versão 18 ou superior: https://nodejs.org

## Instalação (Primeiro Uso)

1. Baixe o projeto do GitHub (botão verde "Code" → "Download ZIP")
2. Extraia o ZIP
3. Clique duas vezes no **INSTALAR.bat** e aguarde terminar
4. Clique duas vezes no **INICIAR.bat**

## Uso Diário

1. Clique duas vezes no **INICIAR.bat**
2. O navegador abrirá automaticamente
3. **NÃO FECHE** a janela preta enquanto usa o sistema

## Funcionalidades

- PDV (Ponto de Venda)
- Cadastro de Produtos
- Cadastro de Clientes
- Sistema de Fiado
- Controle de Caixa
- Relatórios de Vendas

## Um PC só (importante)

O banco fica no PC que roda o **INICIAR.bat** (`database/mercado.db`).
Escolha **um PC oficial/servidor** e rode o INICIAR só nele.
O outro PC abre pelo atalho criado com **CRIAR-ATALHO-OUTRO-PC.bat**,
informando o IP do servidor — nunca rode o INICIAR nos dois PCs,
senão nascem dois bancos separados e produto/venda some de um para o outro.

- Atalho do servidor: **CRIAR-ATALHO-SERVIDOR.bat** (ícone de carrinho)
- O INICIAR mostra o endereço de rede para o outro PC

## Atualização e backup

- No menu, administrador tem **Atualizar sistema**: faz backup antes,
  baixa a versão nova e preserva `database/` e dados locais.
- **ATUALIZAR.bat** é a reserva, se o sistema não abrir.
- Backup automático datado em `database/backups/` (mantém os 30 últimos).
- **Reparar problema** no menu limpa o cache da tela e recarrega,
  sem deslogar e sem apagar dados.
