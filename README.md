# Steam Together

Aplicação independente para comparar bibliotecas públicas da Steam.

## Publicação
1. Em Cloudflare Workers & Pages, crie um Worker conectado ao repositório GitHub.
2. Use o comando de deploy `npx wrangler deploy` na raiz.
3. Configure os segredos STEAM_API_KEY (https://steamcommunity.com/dev/apikey) e SESSION_SECRET (valor aleatório longo, exclusivo).
4. Acesse o endereço HTTPS atribuído ao Worker.

Nunca coloque segredos no GitHub ou no JavaScript público.

## Recursos iniciais
Login OpenID, seleção de amigos públicos, até oito perfis, interseção de bibliotecas, sugestões de jogos que faltam a alguém, filtros de capacidade/modo, preço sob demanda.

## Limitações
A Steam não fornece capacidade de jogadores de modo uniforme. O catálogo inicial é manual e provisório, não uma confirmação oficial. Jogos desconhecidos ficam sem confirmação. Bibliotecas privadas não são tratadas como vazias. Recomendações de jogos que ninguém possui, Friend's Pass, histórico e catálogo abrangente ainda não foram implementados. Antes de divulgação pública, validar o login real, revisar o catálogo e adicionar limites de requisições e proteção contra abuso.
