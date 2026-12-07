# Leonida Explorer — PT-BR

Mapa comunitário independente de GTA VI, adaptado para português brasileiro. O catálogo e a cartografia são derivados do projeto [Leonida Atlas](https://github.com/lmdatech/gta6-leonida-atlas) e de GTADB / Map GTA. A posição dos locais é aproximada; registros sem coordenadas não recebem marcadores.

## Executar

- Node.js 20+ instalado
- `npm install`
- `npm run dev`
- `npm run build`

O catálogo comunitário de 5.723 locais (snapshot do Leonida Atlas v0.8.6) está versionado em quatro arquivos JSON, junto com o mapa-base SVG. O site não depende de carregar esses arquivos do servidor de terceiros. As posições são aproximadas e os registros marcados como UNKNOWN não devem ser tratados como confirmados.

A interface inclui mapa 2D com busca, filtros por categoria e região, favoritos, anotações, progresso de descoberta, importação/exportação de backup, visualização 3D experimental com rotação/zoom/seleção de marcadores e um catálogo de 113 cofres e códigos. Os cofres também aparecem no filtro geral e podem ser isolados pela categoria Cofres e códigos. A busca também localiza códigos, códigos alternativos, pistas e missões associadas; o painel do cofre informa a missão ou condição de desbloqueio quando a fonte fornece esse dado. Os códigos e pistas ficam ocultos até o usuário pedir para revelá-los. Favoritos, locais descobertos e anotações ficam salvos localmente no navegador. Use Exportar/Importar para fazer backup do progresso.

Atalhos: `Ctrl + K` (ou `⌘ + K` no Mac) leva o foco à busca; `Esc` fecha o painel de detalhes. No celular, toque em um resultado ou marcador para abrir os detalhes sobre o mapa.

## Testes de integridade

Execute `npm test` para verificar os 5.723 locais e os 113 códigos, IDs únicos, coordenadas e presença do mapa-base. A mesma validação roda automaticamente antes da publicação.

## Créditos e licenças

- Código adaptado da base Leonida Atlas, Copyright (C) 2026 Emanuel de Almeida, AGPL-3.0-only: https://github.com/lmdatech/gta6-leonida-atlas
- Snapshot de dados e cartografia GTADB / Map GTA incorporados a partir do Leonida Atlas v0.8.6; atribuição `gtadb.org` e colaboradores, CC BY 4.0: https://map.gtadb.org e https://creativecommons.org/licenses/by/4.0/
- Cartografia é comunitária, aproximada e não oficial.
- Projeto de fãs sem afiliação ou endosso da Rockstar Games / Take-Two Interactive.

Este projeto contém modificações próprias; alterações devem ser identificadas e o código-fonte correspondente disponibilizado conforme AGPL-3.0-only.
