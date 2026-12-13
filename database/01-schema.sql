CREATE TABLE CLIENTE (
    cliente_id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    telefone VARCHAR(25) NOT NULL,
    INDEX (nome)
);

CREATE TABLE VENDEDOR (
    vendedor_id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(100) NOT NULL
);

CREATE TABLE PRODUTO (
    produto_id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    preco_real DECIMAL(10,2) NOT NULL CHECK (preco_real >= 0),
    preco_venda DECIMAL(10,2) NOT NULL CHECK (preco_venda > 0),
    INDEX (nome)
);

CREATE TABLE ESTOQUE (
    estoque_id INT AUTO_INCREMENT PRIMARY KEY,
    produto_id INT NOT NULL UNIQUE,
    quantidade INT NOT NULL CHECK (quantidade >= 0),
    FOREIGN KEY (produto_id) REFERENCES PRODUTO(produto_id) ON DELETE CASCADE
);

CREATE TABLE COMPRA (
    compra_id INT AUTO_INCREMENT PRIMARY KEY,
    vendedor_id INT NOT NULL,
    cliente_id INT NOT NULL,
    produto_id INT NOT NULL,
    quantidade INT NOT NULL CHECK (quantidade > 0),
    valor_pago DECIMAL(16,2) NOT NULL CHECK (valor_pago > 0),
    FOREIGN KEY (vendedor_id) REFERENCES VENDEDOR(vendedor_id),
    FOREIGN KEY (cliente_id) REFERENCES CLIENTE(cliente_id),
    FOREIGN KEY (produto_id) REFERENCES PRODUTO(produto_id)
);

CREATE TABLE PAGAMENTO (
    pagamento_id INT AUTO_INCREMENT PRIMARY KEY,
    compra_id INT NOT NULL UNIQUE,
    valor_pago DECIMAL(16,2) NOT NULL CHECK (valor_pago > 0),
    data_pagamento DATE NOT NULL,
    FOREIGN KEY (compra_id) REFERENCES COMPRA(compra_id) ON DELETE CASCADE,
    INDEX (data_pagamento)
);
